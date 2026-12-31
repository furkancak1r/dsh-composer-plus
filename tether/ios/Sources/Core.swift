// Tether core: pinning, pairing, RPC + mux client, Bonjour. Views live in UI.swift.
import Foundation
import CryptoKit
import Network
import Security
import UIKit
import ImageIO
import UserNotifications
import LocalAuthentication

typealias J = [String: Any]
/// `status`: the HTTP status of a refused gateway call (0 for other errors).
struct Fail: LocalizedError { let errorDescription: String?; var status = 0; init(_ m: String, status: Int = 0) { errorDescription = m; self.status = status } }

// MARK: - Pure helpers (covered by Tests.swift)

/// Lowercase 64-hex SHA-256, accepting the "AB:CD:…" form too. nil if malformed.
func normFp(_ s: String) -> String? {
    let n = s.lowercased().replacingOccurrences(of: ":", with: "")
    return n.count == 64 && n.allSatisfy({ "0123456789abcdef".contains($0) }) ? n : nil
}
func sha256Hex(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }
/// The only trust decision: the leaf certificate's DER must hash to the fingerprint from the QR code.
func pinMatches(der: Data, fp: String) -> Bool { normFp(fp) == sha256Hex(der) }
/// Error text with codes (incl. the underlying CFNetwork/stream error) so a field report pins the cause.
func failText(_ e: Error) -> String {
    let n = e as NSError, u = n.userInfo[NSUnderlyingErrorKey] as? NSError
    return "\(n.localizedDescription) [\(n.code)\(u.map { " / \($0.domain) \($0.code)" } ?? "")]"
}
/// Toast text: network failures become one plain sentence; everything else keeps its own message.
func userText(_ e: Error) -> String {
    guard let u = e as? URLError else { return e.localizedDescription }
    switch u.code {
    case .timedOut: return String(localized: "The Mac took too long to answer. Check that DSH is running.")
    case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed:
        return String(localized: "No network connection. Try again when you're back online.")
    case .cannotConnectToHost, .cannotFindHost, .dnsLookupFailed:
        return String(localized: "Can't reach the Mac. Is DSH open and Tailscale or Wi-Fi on?")
    case .serverCertificateUntrusted, .serverCertificateHasBadDate, .serverCertificateNotYetValid, .serverCertificateHasUnknownRoot, .secureConnectionFailed:
        return String(localized: "The Mac's certificate didn't match. Pair again with a fresh QR code.")
    default: return e.localizedDescription
    }
}
/// Gateway refusals (raw English from server.mjs) become one plain sentence; unknown messages pass through.
func gatewayText(_ code: Int, _ m: String) -> String {
    if code == 429 { return String(localized: "Too many requests. Wait a few seconds and try again.") }
    if code == 403, m == "endpoint not allowed" { return String(localized: "This action isn't available from the phone yet.") }
    if code == 413 || m.contains("too large") { return String(localized: "That's too large to send.") }
    if code == 404, m == "no such branch" { return String(localized: "This branch no longer exists.") }
    return m
}
/// The toast's words: a corrupt stored session gets one plain sentence, and any other long technical message from the
/// Mac (paths, stack text) is cut to `limit` characters. The details stay in the Mac's log.
func toastText(_ raw: String, limit: Int = 140) -> String {
    let s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.localizedCaseInsensitiveContains("corrupt"), s.localizedCaseInsensitiveContains("session") {
        return String(localized: "A saved chat couldn't be read. Open it again; if it stays broken, tell Damon.")
    }
    guard s.count > limit else { return s }
    return s.prefix(limit).trimmingCharacters(in: .whitespacesAndNewlines) + "…"
}

/// What the banner tells the user when the Mac is unreachable. On Wi‑Fi with a tailnet address we still
/// point at Tailscale: "same Wi‑Fi" is wrong advice on office/café Wi‑Fi.
func lostHint(onWiFi: Bool, hasTailnet: Bool) -> String {
    if !hasTailnet { return onWiFi ? String(localized: "Can't reach your Mac. Make sure it's awake and on the same Wi‑Fi.")
                                   : String(localized: "Install Tailscale on this iPhone and the Mac to connect away from home.") }
    return onWiFi ? String(localized: "Can't reach your Mac. On the same Wi‑Fi, check it's awake; elsewhere, open Tailscale on both.")
                  : String(localized: "Open Tailscale on this iPhone (and the Mac).")
}

/// iOS lets no app switch another app's VPN on, and a bare tailscale:// is Tailscale's tailnet-lock signing deeplink
/// ("Could not sign device"). So Tether ships a signed one-step Shortcut (Tailscale › Connect, runs without opening
/// Tailscale); run-shortcut executes it with no prompt and returns to tether://tailscale/<ok|error|cancel>.
let tsShortcutName = "Tether Tailscale"
func tailscaleShortcutURL() -> URL {
    var u = URLComponents(string: "shortcuts://x-callback-url/run-shortcut")!
    u.queryItems = [.init(name: "name", value: tsShortcutName)]
        + [("success", "ok"), ("error", "error"), ("cancel", "cancel")].map { .init(name: "x-" + $0.0, value: "tether://tailscale/" + $0.1) }
    return u.url!
}
/// Tunnel interfaces on the current path. iOS keeps a few utun up for its own services, so callers compare sets:
/// a new utun appearing is a VPN (Tailscale) coming up.
func vpnTunnels(_ names: [String]) -> Set<String> { Set(names.filter { $0.hasPrefix("utun") || $0.hasPrefix("ipsec") }) }
let tailscaleStoreURL = URL(string: "https://apps.apple.com/app/id1470499037")!
/// Auto-run only off Wi‑Fi (home LAN needs no tunnel), once per outage, and only once the Shortcut has proven it works
/// (a missing Shortcut would strand the user in the Shortcuts app).
func shouldAutoTailscale(onWiFi: Bool, hasTailnet: Bool, auto: Bool, ready: Bool, tried: Bool) -> Bool {
    !onWiFi && hasTailnet && auto && ready && !tried
}
/// Request time-out per address: 5 s while a fallback address is left; the last one keeps the system's time-out.
func requestTimeout(last: Bool) -> TimeInterval? { last ? nil : 5 }
/// Whether an unreachable Mac gets the Tailscale button: off Wi‑Fi always, and on any Wi‑Fi when the Mac has a tailnet
/// address (office Wi‑Fi to the home Mac needs the tunnel too; Tether cannot tell the home Wi‑Fi from another one).
func offersTailscale(onWiFi: Bool, hasTailnet: Bool) -> Bool { !onWiFi || hasTailnet }
/// Whether the banner explains the lost link: never when connected; a first connect only once it has hung (slow).
func showsLostHint(_ s: Client.Conn, slow: Bool) -> Bool { s == .off || s == .reconnecting || (s == .connecting && slow) }
/// The top "Waiting for your Mac…" pill only on a connected link: while it connects, the screen already says so.
func waitPillShown(_ shown: Bool, _ state: Client.Conn) -> Bool { shown && state == .connected }
/// After the socket closed: a link that worked (iOS closes it in the background, a Wi‑Fi blip) gets a quiet retry that
/// shows "Connecting…" with a spinner. Only a connect that failed counts as an attempt and shows the offline view.
func afterDrop(live: Bool, attempt: Int) -> (attempt: Int, state: Client.Conn) { live ? (0, .connecting) : (attempt + 1, .reconnecting) }
/// The Mac's addresses in the order to try. The one that answered last goes first: from another Wi‑Fi the Mac's LAN
/// address never answers, and each request waited its 5 s time-out before it tried Tailscale. Else LAN first on Wi‑Fi,
/// Tailscale first elsewhere.
func addressOrder(host: String, ts: String?, onWiFi: Bool, last: Client.Route?) -> [(String, Client.Route)] {
    let all: [(String, Client.Route)] = [(host, .lan)] + (ts.map { [($0, .tailscale)] } ?? [])
    let byNet = onWiFi ? all : all.reversed()
    guard let last else { return byNet }
    return byNet.filter { $0.1 == last } + byNet.filter { $0.1 != last }
}
/// A message on its way to the Mac: it shows at once, faded, until the Mac's copy arrives (same request id).
struct Outgoing: Identifiable, Equatable { let id: String; let session: String; let text: String; let attachments: Int }
/// The request id that a user message (a chat event or a queued inbox item) carries from `session/prompt`.
func promptRequestId(_ message: J?) -> String? { ((message?["source"] as? J)?["rpcId"]) as? String }
/// What the Sessions tab shows instead of rows. Sessions need a live link: a cached list while off/reconnecting would
/// look usable but every tap fails, so it is replaced by the offline view. "No sessions" only after a real empty reply.
enum SessionsPlaceholder { case none, loading, empty, offline }
func sessionsPlaceholder(loaded: Bool, count: Int, state: Client.Conn) -> SessionsPlaceholder {
    switch state {
    case .off, .reconnecting: return .offline
    case .connecting: return .loading
    case .connected: return count > 0 ? .none : loaded ? .empty : .loading
    }
}

/// Session title as typed: trimmed, nil when blank (a blank title would leave an unnamed row).
func cleanTitle(_ s: String) -> String? { let t = s.trimmingCharacters(in: .whitespacesAndNewlines); return t.isEmpty ? nil : t }
/// The model chip's short name: the model before its effort ("qwen4-heretic-iq2m · xhigh" → "qwen4-heretic-iq2m"),
/// at most 14 characters. The full name is on the Model and tools page.
func shortModel(_ shown: String?) -> String? {
    guard let s = shown?.components(separatedBy: " · ").first?.trimmingCharacters(in: .whitespaces), !s.isEmpty else { return nil }
    return s.count <= 14 ? s : String(s.prefix(13)) + "…"
}

/// Sidebar accordion: `raw` is newline-joined titles the user toggled; Archived starts folded, others open.
/// shortcut: keyed by title, two workspaces with the same title fold together; key by workspace id if that matters.
func groupFolded(_ raw: String, _ title: String) -> Bool { raw.split(separator: "\n").contains { $0 == title } != (title == String(localized: "Archived")) }
func toggledFold(_ raw: String, _ title: String) -> String {
    var s = raw.split(separator: "\n").map(String.init)
    if let i = s.firstIndex(of: title) { s.remove(at: i) } else { s.append(title) }
    return s.joined(separator: "\n")
}
/// Collapse all projects (Composer Plus): the project groups (a folder, or Ungrouped) that are open now. Pinned and
/// Archived do not count. The button shows only while this list is not empty, as on the desktop.
func openProjects(_ groups: [(title: String, items: [Sess], path: String?)], folds: String) -> [String] {
    groups.filter { ($0.path != nil || $0.title == String(localized: "Ungrouped")) && !groupFolded(folds, $0.title) }.map(\.title)
}
func groupIcon(_ title: String) -> String {
    switch title {
    case String(localized: "Pinned"): "pin"
    case String(localized: "Archived"): "archivebox"
    case String(localized: "Ungrouped"): "tray"
    case String(localized: "All sessions"): "list.bullet"
    default: "folder"
    }
}

/// New-session sheet: folders of past sessions, newest first, each once, minus `excluding` (DSH projects).
func recentFolders(_ sessions: [Sess], excluding: Set<String>) -> [String] {
    var seen = excluding
    return sessions.sorted { ($0.updated ?? .distantPast) > ($1.updated ?? .distantPast) }.map(\.cwd).filter { !$0.isEmpty && seen.insert($0).inserted }
}
/// Project search in a new chat (Composer Plus `projectPicker`): every word of `q` is in one of the texts, case and
/// accents ignored (ğ = g, ı = i); the projects that match, A–Z like Finder ("app2" before "app10").
func searchHit(_ q: String, _ texts: String...) -> Bool {
    let fold = { (s: String) in s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).replacingOccurrences(of: "ı", with: "i") }
    let hay = fold(texts.joined(separator: " "))
    return fold(q).split(whereSeparator: \.isWhitespace).allSatisfy { hay.contains($0) }
}
func pickerProjects(_ ws: [Workspace], query q: String) -> [Workspace] {
    ws.filter { searchHit(q, $0.title, $0.path) }.sorted { $0.title.localizedStandardCompare($1.title) == .orderedAscending }
}
/// Typed Mac folder: trimmed, nil unless absolute or home-relative (a bare name would land in DSH's cwd).
func macPath(_ s: String) -> String? {
    let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
    return t.hasPrefix("/") || t.hasPrefix("~") ? t : nil
}

/// RFC 1918 + link-local IPv4 only: a pairing QR can never point the app at the internet.
func isLANv4(_ h: String) -> Bool {
    let o = h.split(separator: ".", omittingEmptySubsequences: false).map { Int($0) ?? -1 }
    guard o.count == 4, o.allSatisfy({ (0...255).contains($0) }), h.allSatisfy({ $0.isASCII && ($0.isNumber || $0 == ".") }) else { return false }
    return o[0] == 10 || (o[0] == 172 && (16...31).contains(o[1])) || (o[0] == 192 && o[1] == 168) || (o[0] == 169 && o[1] == 254)
}

/// Bonjour may resolve the Mac over the USB cable (169.254.x link-local); the gateway only listens on its Wi‑Fi
/// subnet, so adopting that address would replace a working LAN host with one that always fails.
func bonjourHost(_ h: String) -> Bool { isLANv4(h) && !h.hasPrefix("169.254.") }

/// Tailscale CGNAT IPv4 (100.64.0.0/10) or a lowercase MagicDNS name (*.ts.net): reachable only inside the user's tailnet.
func isTailnet(_ h: String) -> Bool {
    let o = h.split(separator: ".", omittingEmptySubsequences: false).map { Int($0) ?? -1 }
    if o.count == 4, o.allSatisfy({ (0...255).contains($0) }), h.allSatisfy({ $0.isASCII && ($0.isNumber || $0 == ".") }) {
        return o[0] == 100 && (64...127).contains(o[1])
    }
    return h.count <= 253 && h.hasSuffix(".ts.net") && h.count > 7 && !h.hasPrefix(".") && !h.contains("..")
        && h.allSatisfy({ $0.isASCII && ($0.isLowercase || $0.isNumber || $0 == "." || $0 == "-") })
}

struct Invite: Decodable, Equatable { let v: Int; let host: String; let port: Int; let fp: String; let code: String; var ts: String? = nil; var mac: String? = nil }
/// QR / pasted payload from the Mac: `tether://pair?v=1&host&port&fp&code&mac?&ts?` (the iPhone Camera app opens it in
/// Tether), or the older JSON text {"v":1,"host","port","fp","code","ts"?,"mac"?}. ts = the Mac's Tailscale IP, mac = its name.
func parseInvite(_ s: String) -> Invite? {
    let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
    let raw: Invite?
    if let u = URLComponents(string: t), u.scheme == "tether", u.host == "pair" {
        // '+' is a space in form encoding (an older gateway wrote it so); a real '+' arrives as %2B.
        let q = Dictionary((u.percentEncodedQueryItems ?? []).compactMap { i in
            i.value.flatMap { $0.replacingOccurrences(of: "+", with: "%20").removingPercentEncoding }.map { (i.name, $0) }
        }, uniquingKeysWith: { a, _ in a })
        guard let v = q["v"].flatMap({ Int($0) }), let host = q["host"], let port = q["port"].flatMap({ Int($0) }), let fp = q["fp"], let code = q["code"] else { return nil }
        raw = Invite(v: v, host: host, port: port, fp: fp, code: code, ts: q["ts"], mac: q["mac"])
    } else {
        raw = t.data(using: .utf8).flatMap { try? JSONDecoder().decode(Invite.self, from: $0) }
    }
    guard let i = raw, i.v == 1, isLANv4(i.host), (1...65535).contains(i.port), let fp = normFp(i.fp), (1...128).contains(i.code.count),
          i.ts.map(isTailnet) ?? true else { return nil }
    return Invite(v: 1, host: i.host, port: i.port, fp: fp, code: i.code, ts: i.ts, mac: i.mac.flatMap(macLabel))
}

/// Pairings that a new pairing replaces: the same certificate, or the same Mac at the same address with an older
/// certificate (the Mac made a new one). Without this the old entry stays and keeps trying a certificate that is gone.
func replacedBy(_ list: [Pairing], _ p: Pairing) -> Set<String> {
    // An old entry without a name (an older gateway) at the same address is the same Mac: its certificate is gone there.
    // ponytail: two different Macs that used one address at different times and have no name lose the older entry;
    // pairing it again brings it back.
    Set(list.filter { $0.fp == p.fp || ($0.host == p.host && $0.port == p.port && ($0.mac == nil || $0.mac == p.mac)) }.map(\.fp))
}
/// The user's own name for the Mac that a code is for, when this iPhone paired with that Mac before (also with an
/// older certificate: the same match as `replacedBy`). The pair screen then shows that name, not the Mac's own name.
func knownAlias(_ list: [Pairing], _ inv: Invite) -> String? {
    list.first { $0.label != nil && ($0.fp == inv.fp || ($0.host == inv.host && $0.port == inv.port && ($0.mac == nil || $0.mac == inv.mac))) }?.label
}
/// A yes/no that a URLSession delegate callback and the pairing task share (both reach it through the main actor).
final class Flag: @unchecked Sendable { var on = false }

/// What the pair screen shows while one pairing runs. `waiting` carries when the Mac stops waiting for Approve.
enum PairPhase: Equatable {
    case idle, connecting(String), waiting(String, until: Date), done(String), failed(String)
    var busy: Bool { switch self { case .connecting, .waiting, .done: true; default: false } }
}
/// The gateway's refusals → one sentence that says what to do next.
func pairFailText(status: Int, error: String?) -> String {
    switch (status, error) {
    case (403, "pairing denied"): return String(localized: "The Mac denied this iPhone. Click Approve next time.")
    case (403, "pairing expired"): return String(localized: "Nobody clicked Approve on the Mac in time. Scan the code again.")
    case (403, _): return String(localized: "This code was already used or is too old. Scan the new code on the Mac.")
    case (429, _): return String(localized: "Too many tries. Wait a minute, then scan again.")
    default: return String(localized: "The Mac answered with an error (\(status)). Scan the code again.")
    }
}

/// A Mac name from the gateway or the user: trimmed, no control characters, at most 64 characters; nil when blank.
func macLabel(_ s: String) -> String? {
    let t = String(String.UnicodeScalarView(s.unicodeScalars.filter { !CharacterSet.controlCharacters.contains($0) })).trimmingCharacters(in: .whitespacesAndNewlines)
    return t.isEmpty ? nil : String(t.prefix(64))
}

/// Pairings in the picker's order. A new pairing for a Mac that is already in the list (same certificate) replaces it in
/// place and keeps the user's own label; any other Mac is added at the end. There is no limit on the count.
func upserted(_ list: [Pairing], _ p: Pairing) -> [Pairing] {
    guard let i = list.firstIndex(where: { $0.fp == p.fp }) else { return list + [p] }
    var out = list, n = p
    n.label = list[i].label ?? p.label
    out[i] = n
    return out
}
/// The Mac that one tap on the Mac picker switches to: with exactly two paired Macs, the other one; else none (the menu).
func otherMac(_ list: [Pairing], active: String?) -> Pairing? {
    guard list.count == 2, let active, list.contains(where: { $0.fp == active }) else { return nil }
    return list.first { $0.fp != active }
}
/// The Mac to show after `fp` is unpaired: the one that came after it in the list, else the one before it.
func nextActive(_ list: [Pairing], removed fp: String) -> String? {
    guard let i = list.firstIndex(where: { $0.fp == fp }) else { return list.first?.fp }
    let rest = list.filter { $0.fp != fp }
    return rest.isEmpty ? nil : rest[min(i, rest.count - 1)].fp
}
/// UserDefaults key of one per-Mac value. Session ids are unique only inside one DSH, so unread dots, the last seen list
/// and drafts of two Macs must not share a key; each Mac also has its own notification settings (Client.notifyKeys).
/// The first Mac (migrated from the one-Mac build) keeps the old bare key.
func macKey(_ key: String, _ fp: String?, legacy: String?) -> String {
    guard let fp, fp != legacy else { return key }
    return "\(key).\(fp.prefix(16))"
}

/// Splits on fence lines (``` or ~~~, 3 or more; the close is the same character, at least as long, with no info): prose
/// blocks and code blocks; lang is the fence's info string ("" if none). An open fence runs to the end. The same fence
/// rule as the Approve button (`onayBlocks`), so an `onay` block is the code block that its button replaces.
func mdBlocks(_ s: String) -> [(code: Bool, text: String, lang: String)] {
    var out: [(code: Bool, text: String, lang: String)] = [], prose: [String] = []
    var fence: (mark: String, lang: String, body: [String])?
    func flush() { let t = prose.joined(separator: "\n").trimmingCharacters(in: .newlines); if !t.isEmpty { out.append((false, t, "")) }; prose = [] }
    for line in s.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n") {
        // ponytail: any indent opens a code block here (a fence in a nested list); only the Approve rule needs 0–3 spaces.
        let f = fenceLine(String(line.drop { $0 == " " || $0 == "\t" }))
        if let open = fence {
            if let f, f.mark.first == open.mark.first, f.mark.count >= open.mark.count, f.info.isEmpty {
                out.append((true, open.body.joined(separator: "\n").trimmingCharacters(in: .newlines), open.lang)); fence = nil
            } else { fence?.body.append(line) }
        } else if let f { flush(); fence = (f.mark, f.info, []) }
        else { prose.append(line) }
    }
    if let open = fence { out.append((true, open.body.joined(separator: "\n").trimmingCharacters(in: .newlines), open.lang)) }
    flush()
    return out
}

/// One prose line classified for block rendering (headings, lists, quotes, rules); inline syntax stays for AttributedString.
enum MdLine: Equatable { case heading(Int, String), bullet(Int, String), number(Int, String, String), quote(String), rule, blank, text(String) }

/// "| a | b |" → ["a", "b"]; separator rows ("|---|:-:|") → [] so they are dropped; nil when not a table row.
/// Escaped pipes (\|) stay inside the cell as a literal "|".
func tableRow(_ raw: String) -> [String]? {
    let s = raw.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "\\|", with: "\u{E000}")
    guard s.hasPrefix("|"), s.count > 1 else { return nil }
    var cells = s.dropFirst().components(separatedBy: "|").map { $0.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "\u{E000}", with: "|") }
    if s.hasSuffix("|") { cells.removeLast() }
    return cells.allSatisfy { !$0.isEmpty && $0.allSatisfy { "-:".contains($0) } } ? [] : cells
}

enum MdPart: Equatable { case line(String), table([[String]]) }

/// Prose split into plain lines and runs of consecutive table rows; an indented plain line continues the list item above it.
func mdParts(_ prose: String) -> [MdPart] {
    var out: [MdPart] = []
    for l in prose.components(separatedBy: "\n") {
        guard let row = tableRow(l) else {
            if l.hasPrefix("  "), case .text(let t) = mdLine(l), case .line(let p)? = out.last {
                switch mdLine(p) { case .bullet, .number: out[out.count - 1] = .line(p + " " + t); continue
                default: break }
            }
            out.append(.line(l)); continue
        }
        if case .table(var rows)? = out.last { if !row.isEmpty { rows.append(row) }; out[out.count - 1] = .table(rows) }
        else { out.append(.table(row.isEmpty ? [] : [row])) }
    }
    return out
}

// shortcut: line-based (list continuations are joined in mdParts); switch to swift-markdown if replies need nested blocks inside items.
func mdLine(_ raw: String) -> MdLine {
    let body = raw.drop { $0 == " " }, indent = (raw.count - body.count) / 2
    let s = String(body)
    if s.isEmpty { return .blank }
    if ["---", "***", "___"].contains(s) { return .rule }
    let hashes = s.prefix { $0 == "#" }.count
    if (1...6).contains(hashes), s.dropFirst(hashes).first == " " { return .heading(hashes, String(s.dropFirst(hashes + 1))) }
    if let f = s.first, "-*+".contains(f), s.dropFirst().first == " " { return .bullet(indent, String(s.dropFirst(2))) }
    let digits = s.prefix { $0.isNumber }
    if !digits.isEmpty, digits.count <= 3, s.dropFirst(digits.count).hasPrefix(". ") { return .number(indent, String(digits), String(s.dropFirst(digits.count + 2))) }
    if s.hasPrefix(">") { return .quote(String(s.dropFirst()).trimmingCharacters(in: .whitespaces)) }
    return .text(s)
}

/// DSH message content is a string or [ContentBlock]; only text is rendered, images become a marker (or nothing when shown as thumbnails).
func contentText(_ c: Any?, imageMarker: Bool = true) -> String {
    if let s = c as? String { return s }
    return (c as? [J] ?? []).compactMap { b -> String? in
        switch b["type"] as? String {
        case "text": return b["text"] as? String
        case "image": return imageMarker ? "🖼" : nil
        case "file": return "📎 " + (((b["attachment"] as? J)?["name"] as? String) ?? "file")
        default: return nil
        }
    }.joined(separator: "\n")
}

/// An assistant message's content without a text block that is the same (after trim) as the text block before it: one
/// message with two byte-identical text blocks showed its answer twice (2026-11-16, 2026-11-23, 2026-11-27; the cause is
/// not known). The Mac's client.js answerText.
func dropRepeatedText(_ c: Any?) -> Any? {
    guard let blocks = c as? [J] else { return c }
    var last: String? = nil
    return blocks.filter { b in
        guard b["type"] as? String == "text", let t = (b["text"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return true }
        if t == last { return false }
        last = t
        return true
    }
}

/// Queue reorder: a queued message's text, or nil when it has images or files (those rows cannot move).
func queueText(_ item: J) -> String? {
    let c = item["content"]
    if let s = c as? String { return s }
    guard let blocks = c as? [J], blocks.allSatisfy({ $0["type"] as? String == "text" }) else { return nil }
    return blocks.compactMap { $0["text"] as? String }.joined()
}

/// Queue edit: the text of a queued message without the image and file markers (its text blocks, as dsh joins them).
func queueEditText(_ c: Any?) -> String {
    if let s = c as? String { return s }
    return (c as? [J] ?? []).compactMap { $0["type"] as? String == "text" ? $0["text"] as? String : nil }.joined()
}

/// Queue edit: the images and files of a queued message, in order. nil when the message has a block that the editor
/// does not know (a save would drop it), so that message gets no editor.
func queueAttachments(_ c: Any?) -> [(type: String, id: String, name: String)]? {
    var out: [(type: String, id: String, name: String)] = []
    for b in c as? [J] ?? [] {
        let type = b["type"] as? String
        if type == "text" { continue }
        guard type == "image" || type == "file", let a = b["attachment"] as? J, let id = a["attachmentId"] as? String else { return nil }
        out.append((type!, id, a["name"] as? String ?? type!))
    }
    return out
}

/// Queue edit: the new content of a queued message, for the Mac's `queue-edit` route (dsh's own edit when it is text only).
/// The text stays where it was: first when the message had text before its first attachment, else after the attachments.
/// The kept attachments (`keep`: attachment ids) stay in their order; new images, then new files (upload receipt ids)
/// come after them. A blank text is left out. nil: nothing to save (no text, no attachments, or a block that it does not know).
func queueEditContent(original: Any?, text: String, keep: [String], newImages: [Data], newFiles: [String]) -> [J]? {
    guard let atts = queueAttachments(original) else { return nil }
    let blocks = original as? [J] ?? []
    let first = blocks.firstIndex { $0["type"] as? String != "text" }
    let textFirst = first.map { f in blocks.prefix(f).contains { $0["type"] as? String == "text" } } ?? true
    // One `keep` entry keeps one block: a message that carries the same attachment twice can keep one or both.
    var left = keep
    let kept: [J] = atts.compactMap { a in
        guard let i = left.firstIndex(of: a.id) else { return nil }
        left.remove(at: i)
        return ["type": a.type, "attachmentId": a.id]
    }
    // The same image parts as a prompt (Client.promptContent): the composer's JPEG data.
    let added: [J] = newImages.map { ["type": "image", "mediaType": "image/jpeg", "data": $0.base64EncodedString()] }
        + newFiles.map { ["type": "file", "receiptId": $0] }
    let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
    let say: [J] = t.isEmpty ? [] : [["type": "text", "text": t]]
    let out = textFirst ? say + kept + added : kept + added + say
    return out.isEmpty ? nil : out
}

/// Queue edit: the message as the editor showed it (`seen` of the `queue-edit` route), one item per block in order:
/// `["text", text]`, or `[type, attachmentId]` for an image or a file (null when the block has no id). The Mac refuses
/// the save (409) when the message changed since then, for example after an edit on another device.
func queueEditSeen(_ c: Any?) -> [[Any]] {
    if let s = c as? String { return [["text", s]] }
    // The same items as index.js `seenOf` (null for a value that the block does not have), so the two compare equal.
    let or = { (v: String?) -> Any in v ?? NSNull() }
    return (c as? [J] ?? []).map { b in
        let type = b["type"] as? String
        if type == "text" { return ["text", or(b["text"] as? String)] }
        return [or(type), or((b["attachment"] as? J)?["attachmentId"] as? String)]
    }
}

/// Attachment ids of the image blocks in a folded-log message (`{type:"image", attachment:{attachmentId}}`).
func imageIds(_ c: Any?) -> [String] {
    (c as? [J] ?? []).compactMap { $0["type"] as? String == "image" ? ($0["attachment"] as? J)?["attachmentId"] as? String : nil }
}

func usageText(_ u: J) -> String {
    // status line is one lineLimit(1) row: compact counts, cache/reasoning dropped so model + ctx never truncate
    let n = { (k: String) in (u[k] as? Int).map(compactCount) }
    return [("in", n("inputTokens")), ("out", n("outputTokens")), ("total", n("totalTokens"))]
        .compactMap { k, v in v.map { "\(k) \($0)" } }.joined(separator: " · ")
}

/// Full per-field usage, one per line, for the tap-to-expand status detail (the one-line row drops cache/reasoning).
func usageDetail(_ u: J) -> String {
    [(String(localized: "Input"), "inputTokens"), (String(localized: "Output"), "outputTokens"), (String(localized: "Cache read"), "cacheReadTokens"),
     (String(localized: "Cache write"), "cacheWriteTokens"), (String(localized: "Reasoning"), "reasoningTokens"), (String(localized: "Total"), "totalTokens")]
        .compactMap { label, k in (u[k] as? Int).map { "\(label): \($0.formatted())" } }.joined(separator: "\n")
}

/// 950 → "950", 1_234 → "1.2k", 12_345 → "12k", 1_260_000 → "1.3M".
func compactCount(_ n: Int) -> String {
    if n < 1000 { return "\(n)" }
    if n < 1_000_000 { return String(format: n < 10_000 ? "%.1fk" : "%.0fk", Double(n) / 1000).replacingOccurrences(of: ".0k", with: "k") }
    return String(format: "%.1fM", Double(n) / 1_000_000).replacingOccurrences(of: ".0M", with: "M")
}

/// Context occupancy 0…1 from the newest usage sample, using desktop's pressure formula (input + cache read + cache write) / window.
func contextShare(_ u: J?, window: Double?) -> Double? {
    guard let u, let win = window, win > 0, let input = (u["inputTokens"] as? NSNumber)?.doubleValue else { return nil }
    let cache = ["cacheReadTokens", "cacheWriteTokens"].compactMap { (u[$0] as? NSNumber)?.doubleValue }.reduce(0, +)
    return min(1, (input + cache) / win)
}

/// Context is nearly full: warn and offer /compact before the model starts losing history.
func contextHot(_ share: Double?) -> Bool { (share ?? 0) >= 0.8 }

/// Folds one DSH `agent/inbox/spliced` event into the pending-input lists (same splice rule as desktop's inbox projection).
/// Out-of-range splices are clamped: a snapshot window can start after the event that queued an item.
func applySplice(_ inbox: inout [String: [J]], _ d: J) {
    guard let t = d["target"] as? String else { return }
    var list = inbox[t] ?? []
    let start = min(max(d["start"] as? Int ?? 0, 0), list.count)
    let n = min(max(d["removedCount"] as? Int ?? 0, 0), list.count - start)
    list.replaceSubrange(start..<start + n, with: d["inserted"] as? [J] ?? [])
    inbox[t] = list
}

/// "model · effort" from a DSH model selection ({provider, model, reasoningEffort}).
func modelLabel(_ s: J?) -> String? {
    guard let m = s?["model"] as? String else { return nil }
    return [m, s?["reasoningEffort"] as? String].compactMap { $0 }.joined(separator: " · ")
}

/// Whether a shown "model · effort" label is this model (and effort, when given); drives the menu checkmarks.
func modelMatches(_ shown: String?, _ model: String, _ effort: String? = nil) -> Bool {
    guard let shown else { return false }
    if let effort { return shown == model + " · " + effort }
    return shown == model || shown.hasPrefix(model + " · ")
}

func compactJSON(_ v: Any?, limit: Int = 300) -> String {
    guard let v else { return "" }
    if let s = v as? String { return String(s.prefix(limit)) }
    guard JSONSerialization.isValidJSONObject(v), let d = try? JSONSerialization.data(withJSONObject: v, options: [.sortedKeys]) else { return "\(v)".prefix(limit).description }
    return String(decoding: d, as: UTF8.self).prefix(limit).description
}

/// Codex-style tool row title: "name  <main argument>" (command, path, query…); raw JSON only when no known key is present.
func toolSummary(_ name: String, _ args: Any?) -> String {
    let a = args as? J ?? [:]
    let main = ["command", "cmd", "path", "file_path", "filePath", "pattern", "query", "url", "prompt", "description"].lazy.compactMap { a[$0] as? String }.first
    return "\(name) \(main.map { String($0.prefix(300)) } ?? compactJSON(args))".trimmingCharacters(in: .whitespaces)
}

/// The command a command tool runs, from its compact-JSON args (the `Kabuk` section of the command card); nil when
/// the args hold no `command`/`cmd` string, so the card falls back to the raw args text.
func commandText(_ args: String?) -> String? {
    guard let args, let d = args.data(using: .utf8), let v = try? JSONSerialization.jsonObject(with: d) as? J else { return nil }
    for k in ["command", "cmd"] { if let s = v[k] as? String, !s.isEmpty { return s } }
    return nil
}
/// Long output folds in the command card: at most this many lines show until expanded.
let commandOutputFoldLines = 12
/// The output text folded to `commandOutputFoldLines` lines; `foldable` says the output is longer (the expand/collapse
/// button shows then, in both states). Any line break counts, also "\r\n" (one Character in Swift: PTY output).
func foldedOutput(_ o: String) -> (text: String, foldable: Bool) {
    let lines = o.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline)
    guard lines.count > commandOutputFoldLines else { return (o, false) }
    return (lines.prefix(commandOutputFoldLines).joined(separator: "\n"), true)
}

// MARK: - Models

/// One paired Mac. `mac` is the name the Mac reports; `label` is the user's own name for it (wins when set).
struct Pairing: Codable, Identifiable {
    var host: String; var port: Int; var fp: String; var token: String; var deviceId: String; var name: String; var expiresAt: String; var ts: String? = nil
    var mac: String? = nil; var label: String? = nil
    var id: String { fp }
    var title: String { label ?? mac ?? host }
}

/// A picked file waiting to be uploaded with the next prompt.
struct Attachment: Identifiable {
    let id = UUID(); let name: String; let data: Data
    /// The largest file the chat may send: dsh 0.2.2's own image limit (50 MiB, the higher side of REPLY_IMAGE_MAX in
    /// index.js). base64 grows ~33%, so the gateway's body cap (server.mjs MAX_BODY) is 96 MB.
    static let maxBytes = 50 << 20
    static func load(_ url: URL) throws -> Attachment {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        let size = (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
        guard size <= maxBytes else { throw Fail(String(localized: "\(url.lastPathComponent) is larger than 50 MB")) }
        let d = try Data(contentsOf: url)
        guard d.count <= maxBytes else { throw Fail(String(localized: "\(url.lastPathComponent) is larger than 50 MB")) }
        return Attachment(name: url.lastPathComponent, data: d)
    }
}

struct Line: Identifiable {
    /// `turn`: the end of a turn, with its summary ("Completed in 1m 5s"); `failed` = it failed or stopped.
    enum Kind { case user, assistant, reasoning, command, tool, result, error, turn }
    let id = UUID(); let kind: Kind; let text: String
    /// Tool rows only: the result is folded into its call (matched by callId) instead of a separate line.
    var callId: String? = nil; var args: String? = nil; var output: String? = nil; var failed = false
    /// User rows only: image attachment ids, fetched lazily via session/attachment.
    var images: [String] = []
    /// Tool rows only: the tool's name, for the step group's title.
    var tool: String? = nil
    /// The log seq of the event that made this row: a user row's seq is what Roll back sends.
    var seq: Int? = nil
    /// Assistant rows only: the event's time (the Damon reply card's clock).
    var time: Date? = nil
    /// Assistant rows only: every text block joined with nothing between them, as the Host's `reply-image` route counts
    /// them (index.js `textBlocks`). Not de-duplicated: `text` and the Mac card drop a repeated block (dropRepeatedText,
    /// answerText), the Host does not. The image index counts in this text.
    var joined: String? = nil
    /// Assistant rows only: the partial text that a stop or a DSH quit cut (dsh's `interrupted: true`). It shows with its
    /// Stopped mark, as dsh's chat draws it, and is no Damon card: the resumed turn writes the whole reply (2026-11-27).
    var interrupted = false
}
/// The images of a Damon reply in the Host's order (index.js `replyImages(textBlocks(...))`): the phone asks for image i
/// of this list. An image that dsh split across two text blocks counts here, as on the Mac.
func cardImageList(_ l: Line) -> [ReplyImage] { replyImages(l.joined ?? l.text) }

// MARK: - Composer Plus features (the dsh-composer-plus plugin on the Mac; see tether/FEATURES.md)

/// Quote in reply: `quoteText` of client.js for a whole answer at the end of the composer's text. `> ` lines (an empty
/// line as `>`), at most `quoteMax` characters (cut with …), an empty line before it when the field has text, and an empty
/// line after it for the reply.
/// Diff notes (Composer Plus `diffComments`): a note on one line of a Changes diff. The same text rule as the Mac's
/// `notesText`: `path:line` (with " (removed)" for a removed line), the line as a diff block, the note.
struct DiffNote: Equatable, Identifiable {
    let id = UUID()
    let path: String, side: String, line: Int, text: String, note: String
}
/// Each patch row with its old and new line number from the hunk headers (nil for a side the row is not on, and for
/// `@@` and `\ No newline` rows). The same rule as the Mac's `numberedRows`.
func numberedPatch(_ rows: [String]) -> [(line: String, old: Int?, new: Int?)] {
    var oldNo = 0, newNo = 0
    return rows.map { l in
        if l.hasPrefix("@@") {
            if let m = try? /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.firstMatch(in: l), let a = Int(m.1), let b = Int(m.2) { oldNo = a; newNo = b }
            return (l, nil, nil)
        }
        if l.hasPrefix("\\") { return (l, nil, nil) }
        if l.hasPrefix("+") { defer { newNo += 1 }; return (l, nil, newNo) }
        if l.hasPrefix("-") { defer { oldNo += 1 }; return (l, oldNo, nil) }
        defer { oldNo += 1; newNo += 1 }
        return (l, oldNo, newNo)
    }
}
func diffNotesText(_ notes: [DiffNote]) -> String {
    notes.map { n in
        let fence = n.text.contains("```") ? "````" : "```"
        return "`\(n.path):\(n.line)\(n.side == "old" ? " (removed)" : "")`\n\(fence)diff\n\(n.text)\n\(fence)\n\(n.note.trimmingCharacters(in: .whitespacesAndNewlines))"
    }.joined(separator: "\n\n")
}

/// Side chat (Composer Plus `sideChat`): the Bring back text, the same rule as the Mac's `sideBackText`: each question as a
/// `> ` quote, then its answer, at most `sideBackMax` characters (cut with …).
let sideBackMax = 12000
func sideBackText(_ messages: [J]) -> String {
    let parts: [String] = messages.compactMap { m in
        guard let t = (m["text"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        guard m["role"] as? String == "user" else { return t }
        return t.split(separator: "\n", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces).isEmpty ? ">" : "> " + $0 }.joined(separator: "\n")
    }
    let text = parts.joined(separator: "\n\n")
    guard text.unicodeScalars.count > sideBackMax else { return text }
    var s = String.UnicodeScalarView(); s.append(contentsOf: text.unicodeScalars.prefix(sideBackMax - 1))
    return String(s).replacingOccurrences(of: "\\s+$", with: "", options: .regularExpression) + "…"
}
/// The draft with the Bring back text after it (an empty line between).
func sideBackDraft(_ draft: String, _ text: String) -> String {
    guard !text.isEmpty else { return draft }
    let lead = draft.isEmpty || draft.hasSuffix("\n\n") ? "" : draft.hasSuffix("\n") ? "\n" : "\n\n"
    return draft + lead + text + "\n\n"
}

let quoteMax = 2000
func quoteDraft(_ draft: String, _ answer: String) -> String {
    var t = answer.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        .replacingOccurrences(of: "\u{00a0}", with: " ").trimmingCharacters(in: .whitespacesAndNewlines)
    guard !t.isEmpty else { return draft }
    if t.unicodeScalars.count > quoteMax {
        var s = String.UnicodeScalarView(); s.append(contentsOf: t.unicodeScalars.prefix(quoteMax - 1))
        t = String(s).replacingOccurrences(of: "\\s+$", with: "", options: .regularExpression) + "…"
    }
    let quote = t.split(separator: "\n", omittingEmptySubsequences: false)
        .map { $0.trimmingCharacters(in: .whitespaces).isEmpty ? ">" : "> " + $0 }.joined(separator: "\n")
    let lead = draft.isEmpty || draft.hasSuffix("\n\n") ? "" : draft.hasSuffix("\n") ? "\n" : "\n\n"
    return draft + lead + quote + "\n\n"
}

/// Turn rollback: the rows that a rollback took out of the chat. dsh keeps them in the log; its marker message
/// (`composer-plus-rollback`, or `dsh-rewind` from dsh-rewind-plugin) names them in `sourceEventSeqs`. A span is
/// [first, marker], both included. dsh's /compact marker is not a withdraw: its messages stay.
let rollbackSource = "composer-plus-rollback"
let withdrawKinds: Set<String> = [rollbackSource, "dsh-rewind"]
func rollbackSpan(_ e: J) -> ClosedRange<Int>? {
    guard e["type"] as? String == "user/message", let kind = ((e["data"] as? J)?["source"] as? J)?["kind"] as? String, withdrawKinds.contains(kind),
          let seq = e["seq"] as? Int, let first = (e["sourceEventSeqs"] as? [Int])?.min(), first <= seq else { return nil }
    return first...seq
}
/// Redo after a rollback: the newest rollback can be redone while nothing came after it. Its marker is the chat's last
/// user/message (a later message, also dsh's own context note of a new turn, ends the offer). The same rule as
/// `redoTarget` in index.js.
func redoTarget(_ events: [J]) -> Int? {
    guard let last = events.last(where: { $0["type"] as? String == "user/message" }),
          ((last["data"] as? J)?["source"] as? J)?["kind"] as? String == rollbackSource,
          (last["sourceEventSeqs"] as? [Int])?.isEmpty == false else { return nil }
    return last["seq"] as? Int
}
/// The Redo offer that shows: the Mac's offer while it is still the chat's newest rollback and the chat is idle.
func redoShown(offer: Int?, events: [J], running: Bool) -> Int? {
    guard let offer, !running, redoTarget(events) == offer else { return nil }
    return offer
}
/// The events that the chat shows: without those in a rollback span.
func withoutRolledBack(_ events: [J]) -> [J] {
    let spans = events.compactMap(rollbackSpan)
    guard !spans.isEmpty else { return events }
    return events.filter { e in (e["seq"] as? Int).map { s in !spans.contains { $0.contains(s) } } ?? true }
}

/// One-click Continue: the seq that `/api/composer-plus.continue` resumes after. The newest turn event decides: an open
/// turn (its turn/start), or a turn that ended other than "completed" (stopped, failed, cut off). nil: nothing to continue.
func continueAfter(_ events: [J]) -> Int? {
    for e in events.reversed() {
        switch e["type"] as? String {
        case "turn/end": return ((e["data"] as? J)?["reason"] as? J)?["kind"] as? String == "completed" ? nil : e["seq"] as? Int
        case "turn/start": return e["seq"] as? Int
        default: continue
        }
    }
    return nil
}

/// Complete while typing: the same rules as on the Mac: 3+ characters, at most 4000, not a slash command.
func completable(_ typed: String) -> Bool {
    let t = typed.trimmingCharacters(in: .whitespacesAndNewlines)
    return t.count >= 3 && typed.count <= 4000 && !t.hasPrefix("/")
}
/// The rest of a completion that still fits what is typed now (typing along the guess needs no new ask); nil otherwise.
func completionRest(typed: String, asked: String, completion: String) -> String? {
    let full = asked + completion
    guard typed.count >= asked.count, full.count > typed.count, full.hasPrefix(typed) else { return nil }
    return String(full.dropFirst(typed.count))
}

/// Improve prompt: the same rules as on the Mac: some text, at most 8000 characters, not a slash command, except
/// `/goal <objective>` (and `/goal edit <objective>`): the Mac rewrites the objective and keeps the command.
func improvable(_ draft: String) -> Bool {
    let t = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    return !t.isEmpty && draft.utf16.count <= 8000 && (!t.hasPrefix("/") || goalObjective(t)) // the Mac counts UTF-16 units (JS length)
}
/// `/goal` followed by an objective (not a control word such as `clear`), the Mac's `goalDraft` rule.
func goalObjective(_ t: String) -> Bool {
    guard let m = t.range(of: #"^/goal(\s+edit)?\s+\S"#, options: [.regularExpression, .caseInsensitive]) else { return false }
    let rest = t[t.index(before: m.upperBound)...].trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    return !["clear", "pause", "resume", "edit"].contains(rest)
}

/// Next message prediction: the seq of the newest turn/end when it is the last turn event and finished normally.
func predictAfter(_ events: [J]) -> Int? {
    for e in events.reversed() {
        switch e["type"] as? String {
        case "turn/end": return ((e["data"] as? J)?["reason"] as? J)?["kind"] as? String == "completed" ? e["seq"] as? Int : nil
        case "turn/start": return nil
        default: continue
        }
    }
    return nil
}

/// Next waiting chat (Composer Plus `nextWaiting`): one chat that waits for you. `done`: a green dot (a finished turn
/// that you did not open), else orange (a question, an approval or a plan review). `since`: when this iPhone first saw it.
struct Waiting: Equatable { let id: String; let done: Bool; let since: Date }
/// The chats that wait for you, next first: orange before green, the longest-waiting first in each group (a tie keeps
/// the order given: the prompts as they came, then the green chats in list order). The same order as the Mac's
/// `waitingOrder` (client.js). A subagent's request counts for its top-level chat, as dsh shows it there. Unknown chats
/// and the chat on screen (`open`) are left out. `seen` (wait key → first time) keeps the times and forgets ended waits.
func waitingOrder(prompts: [Prompt], finished: Set<String>, sessions: [Sess], open: String?, seen: inout [String: Date], now: Date) -> [Waiting] {
    let byId = Dictionary(sessions.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
    func root(_ id: String) -> String? {
        var s = byId[id], hops = 0
        while let p = s?.parent, hops < 16 { s = byId[p]; hops += 1 }
        return s?.parent == nil ? s?.id : nil
    }
    var keys: [(key: String, id: String, done: Bool)] = [], orange = Set<String>()
    for p in prompts { // one entry per chat: orange wins over green
        guard let a = p.agentId, let r = root(a), !orange.contains(r) else { continue }
        orange.insert(r); keys.append(("ask:\(p.id)", r, false))
    }
    for s in sessions where s.parent == nil && finished.contains(s.id) && !orange.contains(s.id) { keys.append(("done:\(s.id)", s.id, true)) }
    let live = Set(keys.map(\.key))
    seen = seen.filter { live.contains($0.key) }
    var out: [Waiting] = []
    for k in keys {
        let t = seen[k.key] ?? now
        seen[k.key] = t
        if k.id != open { out.append(Waiting(id: k.id, done: k.done, since: t)) }
    }
    return out.enumerated().sorted { a, b in
        a.element.done != b.element.done ? !a.element.done : a.element.since != b.element.since ? a.element.since < b.element.since : a.offset < b.offset
    }.map(\.element)
}

/// Option buttons (Composer Plus `optionPicks`): the words of client.js `OPTION_HEADINGS` and `OPTION_RECOMMENDED`.
/// test/option-picks.test.mjs fails when the two lists differ from client.js.
let optionHeadings = ["Options", "Choices", "Next steps", "Seçenekler", "Sonraki adımlar", "选项", "下一步", "Opciones", "Próximos pasos",
    "Opções", "Próximos passos", "Choix", "Prochaines étapes", "Optionen", "Nächste Schritte", "Варианты", "Следующие шаги", "選択肢",
    "次のステップ", "선택지", "다음 단계", "Opsi", "Pilihan", "Langkah selanjutnya", "Lựa chọn", "Các bước tiếp theo", "विकल्प", "अगले कदम"]
let optionRecommended = ["recommended", "önerilen", "推荐", "recomendado", "recomendada", "recommandé", "recommandée", "empfohlen",
    "рекомендуется", "рекомендуемый", "推奨", "おすすめ", "권장", "추천", "disarankan", "direkomendasikan", "khuyên dùng", "đề xuất",
    "अनुशंसित", "सुझाया गया"]
/// The Mac's `fold` (case, accents, width, Turkish ı).
private func optionFold(_ s: String) -> String {
    s.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: nil).replacingOccurrences(of: "ı", with: "i")
}
private let optionHeadingWords = Set(optionHeadings.map(optionFold)), optionRecommendedWords = Set(optionRecommended.map(optionFold))
private let optionItemRE = try! NSRegularExpression(pattern: #"^([0-9]{1,2})([.)])(?:[ \t]+(.*))?$"#)
private let optionHashRE = try! NSRegularExpression(pattern: #"^#{1,4}[ \t]+(.+?)[ \t#]*$"#)
private let optionBoldRE = try! NSRegularExpression(pattern: #"^(?:\*\*|__)(.+?)(?:\*\*|__)[ \t]*[:：]?[ \t]*$"#)
private let optionMarkRE = try! NSRegularExpression(pattern: #"[ \t]*(\*\*|__)?[(（][ \t]*([^()（）\n]{1,40}?)[ \t]*[)）](\*\*|__)?"#)
private let optionLinkRE = try! NSRegularExpression(pattern: #"\[([^\]]*)\]\([^)]*\)"#)
private let optionFenceRE = try! NSRegularExpression(pattern: #"^ {0,3}(```|~~~)"#)
/// The groups of the first match of `re` in `s` (group 0 is the whole match); nil without a match.
private func groups(_ re: NSRegularExpression, _ s: String) -> [String?]? {
    let ns = s as NSString
    guard let m = re.firstMatch(in: s, range: NSRange(location: 0, length: ns.length)) else { return nil }
    return (0..<m.numberOfRanges).map { m.range(at: $0).location == NSNotFound ? nil : ns.substring(with: m.range(at: $0)) }
}
private func isOptionHeading(_ line: String) -> Bool {
    guard let raw = (groups(optionHashRE, line) ?? groups(optionBoldRE, line))?[1] else { return false }
    let text = raw.replacingOccurrences(of: #"[*_]"#, with: "", options: .regularExpression)
        .replacingOccurrences(of: #"[ \t]*[:：]$"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
    return optionHeadingWords.contains(optionFold(text))
}
private func leadingBlank(_ l: String) -> Int { l.prefix { $0 == " " || $0 == "\t" }.count }
private func trimEnd(_ l: String) -> String { var s = l; while let c = s.last, c.isWhitespace { s.removeLast() }; return s }

/// One option of an answer: `label` is the button text (the item's first line without Markdown marks, at most 200
/// characters); `text` is the whole item, its later lines too (the sent message).
struct ChatOption: Equatable { let n: Int; let label: String; let text: String; let recommended: Bool }
/// The options at the end of an answer: the same rule as client.js `parseOptions` (one test table for both). The list
/// is the last block: 1 to 9 items numbered from 1 with one delimiter, right under a heading (`#`–`####`) or a bold line
/// whose text is one of `optionHeadings`. Anything else gives no options: a wrong button is worse than none.
func parseOptions(_ text: String) -> [ChatOption] {
    var lines = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n")
    let blank = { (l: String) in l.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    while let l = lines.last, blank(l) { lines.removeLast() }
    // From the end: the list (items, indented lines, blank lines); the line above it must be the heading.
    let at = optionListStart(lines) - 1
    guard at >= 0, isOptionHeading(lines[at]) else { return [] }
    // A heading inside a code block is code. A fence inside the list is indented: it is part of an item.
    var fenced = false
    for l in lines[..<at] where groups(optionFenceRE, l) != nil { fenced.toggle() }
    guard !fenced else { return [] }
    var items: [(n: Int, delimiter: String, first: String, rest: [String])] = []
    for l in lines[(at + 1)...] {
        if let g = groups(optionItemRE, l), let n = g[1].flatMap({ Int($0) }) { items.append((n, g[2] ?? "", g[3] ?? "", [])) }
        else if !items.isEmpty { items[items.count - 1].rest.append(l) }
        else if !blank(l) { return [] } // an indented line before the first item is not part of a list
    }
    guard (1...9).contains(items.count) else { return [] }
    var out: [ChatOption] = []
    for (i, item) in items.enumerated() {
        guard item.n == i + 1, item.delimiter == items[0].delimiter else { return [] }
        // The recommended mark leaves the item; other parentheses stay.
        var marked = false, first = item.first
        let ns = item.first as NSString
        for m in optionMarkRE.matches(in: item.first, range: NSRange(location: 0, length: ns.length)).reversed() {
            let word = ns.substring(with: m.range(at: 2))
            if optionRecommendedWords.contains(optionFold(word)) {
                marked = true
                first = (first as NSString).replacingCharacters(in: m.range, with: "")
            }
        }
        first = first.trimmingCharacters(in: .whitespacesAndNewlines)
        var label = optionLinkRE.stringByReplacingMatches(in: first, range: NSRange(location: 0, length: (first as NSString).length), withTemplate: "$1")
        label = label.replacingOccurrences(of: #"\*\*|__|`"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !label.isEmpty else { return [] }
        var rest = item.rest
        while let l = rest.last, blank(l) { rest.removeLast() }
        let indent = rest.filter { !blank($0) }.map(leadingBlank).min() ?? 0
        // ponytail: the Mac counts 200 UTF-16 units, this counts characters; they differ only for emoji and rare scripts.
        out.append(ChatOption(n: item.n, label: label.count > 200 ? String(label.prefix(199)) + "…" : label,
                              text: ([first] + rest.map { trimEnd(String($0.dropFirst(min(indent, leadingBlank($0))))) }).joined(separator: "\n"),
                              recommended: marked))
    }
    return out
}

/// The option list that the open chat offers now (client.js `chatOffer`, read from the log): the last answer of the
/// newest turn that a rollback did not withdraw (both marker kinds; a rollback hides a turn from its user message on,
/// so the turn's own `turn/start` stays in the log), when that turn finished normally and its answer is at or after a
/// fork's inherited event count `from` (rule 10: the parent's answers offer nothing). The answer's text blocks are
/// joined as dsh joins them. `latest`: the newest turn start, withdrawn turns too (a pick waits for a newer turn).
struct OptionOffer: Equatable { let seq: Int; let latest: Int; let options: [ChatOption] }
func chatOffer(_ events: [J], from: Int = 0, quiet: Bool = false) -> OptionOffer? {
    let spans = events.compactMap(rollbackSpan)
    var turns: [(start: Int, end: Int?, completed: Bool, answer: J?, loud: Bool)] = []
    var humans: [Int] = []
    let answerText = { (a: J) -> String in
        let blocks = dropRepeatedText(((a["data"] as? J)?["message"] as? J)?["content"]) as? [J] ?? []
        return blocks.compactMap { $0["type"] as? String == "text" ? $0["text"] as? String : nil }.joined()
    }
    for e in events {
        guard let seq = e["seq"] as? Int else { continue }
        switch e["type"] as? String {
        case "turn/start": turns.append((seq, nil, false, nil, false))
        case "user/message":
            let kind = (((e["data"] as? J)?["source"]) as? J)?["kind"] as? String
            if kind == nil || kind == "user", !spans.contains(where: { $0.contains(seq) }) { humans.append(seq) }
        case "assistant/message":
            if let i = turns.indices.last, turns[i].end == nil {
                turns[i].answer = e
                // A text that is not only `[quiet]` (also one sent with a tool call) makes the turn news (quietTurnSet).
                let t = answerText(e)
                if !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, !quietReply(t) { turns[i].loud = true }
            }
        case "turn/end":
            if let i = turns.indices.last, turns[i].end == nil {
                turns[i].end = seq
                turns[i].completed = ((e["data"] as? J)?["reason"] as? J)?["kind"] as? String == "completed"
            }
        default: break
        }
    }
    // client.js chatOffer: in the assistant chat (`quiet`), a hidden news turn after the answer (completed, each of its texts
    // only `[quiet]`) keeps the answer's options, unless a message of yours came after that answer. A running or stopped
    // turn, a turn without an answer and a news turn with other text (also with a tool call) end them.
    let kept = Array(turns.filter { t in let s = (t.answer?["seq"] as? Int) ?? t.end ?? t.start; return !spans.contains { $0.contains(s) } }.reversed())
    var i = 0
    while quiet, i < kept.count - 1, kept[i].completed, !kept[i].loud, let a = kept[i].answer, quietReply(answerText(a)) { i += 1 }
    guard let latest = turns.last?.start, i < kept.count else { return nil }
    let turn = kept[i]
    if i > 0 {
        let after = (turn.answer?["seq"] as? Int) ?? Int.max
        if humans.contains(where: { $0 > after }) { return nil }
    }
    guard turn.completed, let answer = turn.answer, let seq = answer["seq"] as? Int, seq >= from else { return nil }
    let options = parseOptions(answerText(answer))
    return options.isEmpty ? nil : OptionOffer(seq: seq, latest: latest, options: options)
}

/// Approve button (Composer Plus `approveButton`): the Mac's rule, ported from client.js `onayBlocks`, `approvable` and
/// `turnApprovals`. The expressions are client.js APPROVAL_CHARS, APPROVAL_HOLD, APPROVAL_STOP, APPROVAL_SCOPE_OFF,
/// APPROVAL_LIVE_WORD, DEPLOY_ASK and DEPLOY_LINE (JS `[^]` written as `[\s\S]`);
/// test/tether-approve.test.mjs fails when they differ, and test/fixtures/approval-blocks.json is one table for both apps.
/// ponytail: any product word in the deploy line (the Mac's `deployProducts` setting is not on the phone); the gate
/// refuses a product that it does not know.
let approvalMax = 500
private let approvalChars = try! NSRegularExpression(pattern: #"^[\x20-\x7E\n\tçğıöşüâîûÇĞİÖŞÜÂÎÛ‘’“”–—…→«»]*$"#)
private let approvalHold = try! NSRegularExpression(pattern: #"(?<![\p{L}\p{N}])(?:(?<!\p{L}{2,20}(?:(?<!l)[ae]r|[ıiuü]r|m[ae]z)s[ae]n?\s{1,3})(?:dur|durdur|durdurun|durun)|bekle|bekleyin|bekleyelim|beklesin|iptal\p{L}*|ertele\p{L}*|vazgeç\p{L}*|hayır|stop|cancel|do not|don't|onay\p{L}*\s{1,3}geri\s{1,3}(?:al|çek)\p{L}*|onay\p{L}*\s{1,3}kald[ıi]r\p{L}*|onaylam[ıi]yorum|onaylamad[ıi]m|onay\s{1,3}verm(?:edim|iyorum)|(?:şimdi|hemen|simdi)\s{1,3}(?:yapma|yapmayın|olmaz)|deploy\p{L}{0,4}(?:['’]\p{L}{1,4})?(?:\s{1,3}\p{L}{1,15}){0,2}\s{1,3}(?:etme|etmeyin|etmeyelim|etmesin|edilmesin|edilmeyecek|yapma|yapmayın|yapmayalım|yapılmasın|yapılmayacak)|(?:yayınla|(?<!yeniden\s{1,3})başlat|kur)(?:ma|mayın|mayalım|masın)|(?:yayınlan|başlatıl|kurul|alın)masın|canlıya\s{1,3}(?:alma|almayın|çıkma|çıkmayın)|(?:deploy|yayın|canlı|başlat|güncelle)\p{L}{0,8}(?:['’]\p{L}{1,4})?(?:\s{1,3}\p{L}{1,15}){0,2}\s{1,3}(?:olmaz|dokunma|dokunmayın|askıya\s{1,3}al\p{L}*|yok|edilmeyecek))(?![\p{L}\p{N}])"#)
/// client.js APPROVAL_STOP: Auto review's whole approval stop list, at any place of every block (2026-11-28).
private let approvalStop = try! NSRegularExpression(pattern: #"(?<![\p{L}\p{N}])(dur|durdur\p{L}*|durun|bekle|bekleyelim|iptal\p{L}*|yapma|etme|kurma|yayınlama|gönderme|silme|atma|başlatma|\p{L}+m[ae]y(?:ın|in|alım|elim)|\p{L}+m[ae]s[ıi]n|ertele\p{L}*|vazgeç\p{L}*|geri al\p{L}*|geri çek\p{L}*|bırak|hayır|kalsın|yok|gerek yok|onay vermedim|onaylamıyorum|stop|cancel|do not|don't)(?![\p{L}\p{N}])"#)
private let approvalScopeOff = try! NSRegularExpression(pattern: #"canli\p{L}* +değil|(?:canli\p{L}* +)?deploy\p{L}*(?:['’]\p{L}+)? +ayri +onay\p{L}*|yalniz +yerel"#)
private let approvalLiveWord = try! NSRegularExpression(pattern: #"deploy|canli|yayin"#)
private let deployAsk = try! NSRegularExpression(pattern: #"^(?:onayliyorum:? *)?canli +deploy +[a-z][a-z0-9-]{1,30} +(?:[0-9a-f]{4,40}|simdi|saat)(?![\p{L}\p{N}])|^(?=[\s\S]*canli)(?=[\s\S]*deploy)[\s\S]*(?<![\p{L}\p{N}])(?=[0-9]*[a-f])[0-9a-f]{7,40}(?![\p{L}\p{N}])"#)
private let deployLine = try! NSRegularExpression(pattern: #"^(?:onayliyorum:? {1,3})?canli {1,3}deploy {1,3}([a-z][a-z0-9-]{1,30}) {1,3}(?=[0-9]*[a-f])[0-9a-f]{7,40} {1,3}(?:saat {1,3}(?:[01]\d|2[0-3])[:.][0-5]\d|simdi) {0,20}\.?$"#)
/// client.js FENCE_LINE: a block with a code fence line in it is two blocks with a lost end; no button sends it.
private let approvalFence = try! NSRegularExpression(pattern: #"(?m)^[ \t]*(?:`{3,}|~{3,})"#)
/// client.js FENCE_ONLY: a line that is only a fence of an `onay` block. A line with other words after the fence is text.
private let approvalFenceOnly = try! NSRegularExpression(pattern: #"(?i)^\s*(?:`{3,}|~{3,})\s*(?:onay\s*)?$"#)
/// src/approval-kinds.mjs DEPLOY_NAME: a word that can be a product in a live deploy line.
private let deployName = try! NSRegularExpression(pattern: #"(?<![\p{L}\p{N}-])[a-z][a-z0-9-]{1,30}(?![\p{L}\p{N}-])"#)
/// client.js onayBlocks' fence line; JS `.` is written as the class of what it matches here.
private let onayFenceRE = try! NSRegularExpression(pattern: #"^( {0,3})(?:(`{3,})([^`]*)|(~{3,})([^\n\r\u2028\u2029]*))$"#)
/// What JS `trim()` removes: Zs, tab, VT, FF, line ends and U+FEFF.
let jsTrim = CharacterSet.whitespaces.union(CharacterSet(charactersIn: "\n\r\u{0B}\u{0C}\u{2028}\u{2029}\u{FEFF}"))
/// A fence line: its mark (``` or ~~~…), its trimmed info string and whether it is indented; nil for any other line.
func fenceLine(_ line: String) -> (mark: String, info: String, indented: Bool)? {
    guard let g = wholeMatch(onayFenceRE, line), let mark = g[2] ?? g[4] else { return nil }
    return (mark, (g[3] ?? g[5] ?? "").trimmingCharacters(in: jsTrim), g[1] != "")
}
private func hits(_ re: NSRegularExpression, _ s: String) -> Bool { re.firstMatch(in: s, range: NSRange(location: 0, length: (s as NSString).length)) != nil }
/// The groups of a match that covers all of `s`: JS `$` (no `m` flag) is the end of the text only; ICU's `$` also matches
/// before a last line end.
private func wholeMatch(_ re: NSRegularExpression, _ s: String) -> [String?]? {
    let ns = s as NSString
    guard let m = re.firstMatch(in: s, range: NSRange(location: 0, length: ns.length)), m.range.length == ns.length else { return nil }
    return (0..<m.numberOfRanges).map { m.range(at: $0).location == NSNotFound ? nil : ns.substring(with: m.range(at: $0)) }
}
/// client.js passesGate: Auto review's deploy gate refuses an approval with a hold or stop word, and a live deploy approval
/// that is not its strict line; such a block gets no button.
private func passesGate(_ text: String) -> Bool {
    let tr = Locale(identifier: "tr")
    let held = { (re: NSRegularExpression) in hits(re, text.lowercased(with: tr)) || hits(re, text.lowercased()) }
    let flat = text.precomposedStringWithCanonicalMapping.trimmingCharacters(in: jsTrim).replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
    if hits(approvalStop, flat.lowercased(with: tr)) || hits(approvalStop, flat.lowercased()) { return false }
    let folded = gateFold(text)
    let scope = gateScope(folded)
    if hits(approvalLiveWord, scope) && held(approvalHold) { return false }
    return !hits(deployAsk, scope) || wholeMatch(deployLine, folded) != nil
}
/// A gateFold text without its not-live phrases (client.js APPROVAL_SCOPE_OFF).
private func gateScope(_ folded: String) -> String {
    approvalScopeOff.stringByReplacingMatches(in: folded, range: NSRange(location: 0, length: (folded as NSString).length), withTemplate: " ")
}
/// client.js gateFold: the text form of the deploy gate's expressions.
private func gateFold(_ text: String) -> String {
    text.precomposedStringWithCanonicalMapping.lowercased(with: Locale(identifier: "tr")).replacingOccurrences(of: "ı", with: "i").replacingOccurrences(of: "ş", with: "s")
        .replacingOccurrences(of: #"[^\S\n]"#, with: " ", options: .regularExpression).trimmingCharacters(in: jsTrim)
}
/// client.js `approvable`: a sentence that gets a button (at most `approvalMax` UTF-16 units, only APPROVAL_CHARS, no
/// code fence line).
func approvable(_ text: String) -> Bool {
    !text.isEmpty && text.utf16.count <= approvalMax && !hits(approvalFence, text) && wholeMatch(approvalChars, text.precomposedStringWithCanonicalMapping) != nil && passesGate(text)
}
/// client.js `onayBlocks`: the bodies of the closed, top-level `onay` blocks of `text`, also the ones that get no button.
func onayBlocks(_ text: String) -> [String] {
    var out: [String] = []
    var fence: (mark: String, approval: Bool, body: [String])?
    for line in text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n") {
        let g = fenceLine(line)
        if let f = fence {
            if let g, g.mark.first == f.mark.first, g.mark.count >= f.mark.count, g.info.isEmpty {
                if f.approval { out.append(f.body.joined(separator: "\n").trimmingCharacters(in: jsTrim)) }
                fence = nil
            } else { fence?.body.append(line) }
        } else if let g { fence = (g.mark, !g.indented && g.info.lowercased() == "onay", []) }
    }
    return out
}

// A later message that takes an approval back: src/approval-kinds.mjs trFold, revokeRead, contentWordsOf and revokeWordOf
// (test/tether-approve.test.mjs compares the expression, the limits and the frame words).
private let revokePhrase = try! NSRegularExpression(pattern: #"(?<![\p{L}\p{N}])(?:onay\p{L}*\s+(?:geri\s+(?:al|cek)|kaldir)|geri\s+(?:al|cek)\p{L}*\s+onay|onaylam\p{L}*|onay\s+verm\p{L}*|vazgec\p{L}*|iptal\s+e[dt]\p{L}*|(?:dur|durdur\p{L}*|durun|stop|cancel)(?![\p{L}\p{N}]))"#)
private let revokeShortMax = 60, revokeWordMin = 5
private let revokeFrame: Set<String> = ["onayl", "canli", "degil", "yalni", "yerel", "ayric", "sadec", "simdi", "hemen"]
private let approvalWord = try! NSRegularExpression(pattern: #"[\p{L}\p{N}]+"#)
private func approvalWords(_ s: String) -> [String] {
    let ns = s as NSString
    return approvalWord.matches(in: s, range: NSRange(location: 0, length: ns.length)).map { ns.substring(with: $0.range) }
}
private func trFold(_ s: String) -> String {
    s.replacingOccurrences(of: #"\p{Cf}"#, with: "", options: .regularExpression).lowercased(with: Locale(identifier: "tr")).decomposedStringWithCompatibilityMapping
        .replacingOccurrences(of: #"\p{M}"#, with: "", options: .regularExpression).replacingOccurrences(of: "ı", with: "i")
}
private func hasStopWord(_ s: String) -> Bool {
    let flat = approvalFold(s)
    return hits(approvalStop, flat.lowercased(with: Locale(identifier: "tr"))) || hits(approvalStop, flat.lowercased())
}
/// The stems (the first letters) of the words of `revokeWordMin` letters or more.
private func approvalStems(_ words: [String]) -> [String] {
    words.filter { $0.unicodeScalars.count >= revokeWordMin }.map { String(String.UnicodeScalarView($0.unicodeScalars.prefix(revokeWordMin))) }
}
private func contentStems(_ s: String) -> Set<String> {
    let lower = s.replacingOccurrences(of: #"\p{Cf}"#, with: "", options: .regularExpression).precomposedStringWithCanonicalMapping.lowercased(with: Locale(identifier: "tr"))
    return Set(approvalStems(approvalWords(lower).filter { !hasStopWord($0) }.map(trFold))).subtracting(revokeFrame)
}

/// client.js approvalFold: NFC, white space as one space.
private func approvalFold(_ s: String) -> String {
    s.precomposedStringWithCanonicalMapping.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: jsTrim)
}
private let approvalTokenLine = try! NSRegularExpression(pattern: #"^onay-jetonu: ?([A-Za-z0-9-]+)\.?$"#)
/// client.js approvalLines: a text as lines to compare, each between new lines, without empty lines and without the fence
/// lines of an `onay` block.
private func approvalLines(_ text: String) -> String {
    let lines = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n")
        .filter { !hits(approvalFenceOnly, $0) }.map(approvalFold).filter { !$0.isEmpty }
    return "\n" + lines.map { l in wholeMatch(approvalTokenLine, l)?[1].map { "onay-jetonu: \($0)" } ?? l }.joined(separator: "\n") + "\n"
}
/// client.js deployTokenOf: the token of a strict live deploy line, its product (it has no token line).
private func deployToken(_ sentence: String) -> String? { wholeMatch(deployLine, gateFold(sentence))?[1].map { "canli-deploy-\($0)" } }
/// src/approval-kinds.mjs deployTokensOf: the live deploy lines that a newer block about a live deploy in any form replaces.
private func deployTokens(_ sentence: String) -> [String] {
    let folded = gateFold(sentence), scope = gateScope(folded), ns = folded as NSString
    guard scope.contains("canli"), scope.contains("deploy") else { return [] }
    return deployName.matches(in: folded, range: NSRange(location: 0, length: ns.length)).map { "canli-deploy-" + ns.substring(with: $0.range) }
}
/// client.js onayListOf: an `onay` block of an answer, also one that gets no button. A strict live deploy line (`deploy`)
/// has its product as its token. `replaces`: the tokens of the older deploy lines that it replaces.
private struct OnayBlock { let body, sentence, lines: String; let token: String?; let deploy: Bool; let replaces: [String] }
private let onayTokenRE = try! NSRegularExpression(pattern: #"^[ \t]*onay-jetonu:[ \t]*([A-Za-z0-9-]+)\.?[ \t]*$"#)
private func onayList(_ text: String) -> [OnayBlock] {
    onayBlocks(text).filter { !$0.isEmpty }.map { body in
        var own = body, token: String?
        var lines = body.components(separatedBy: "\n"); let last = lines.removeLast()
        let rest = lines.joined(separator: "\n").trimmingCharacters(in: jsTrim)
        if !rest.isEmpty, let id = wholeMatch(onayTokenRE, last)?[1] { own = rest; token = id } // else: one sentence without a token
        let sentence = approvalFold(own), live = deployToken(sentence)
        return OnayBlock(body: body, sentence: sentence, lines: approvalLines(own), token: live ?? token, deploy: live != nil, replaces: deployTokens(sentence))
    }
}
/// client.js readSaid: your message for the approvals before it. `typed`: it is more than a tap on approvals (other words,
/// no text, or an image: `extra`). `deploys`: the tokens of the live deploy lines that a tap sent. A block without a button
/// is never a tap: its words are yours.
private struct SaidRead {
    let lines: String, typed: Bool, deploys: Set<String>, phrase: Bool, word: Bool, short: Bool, stems: [String]
    init(_ text: String, extra: Bool, known: [OnayBlock]) {
        lines = approvalLines(text)
        var rest = lines
        for b in known.sorted(by: { $0.lines.utf16.count > $1.lines.utf16.count }) where rest.range(of: b.lines, options: .literal) != nil && approvable(b.body) {
            while let r = rest.range(of: b.lines, options: .literal) { rest.replaceSubrange(r, with: "\n") }
        }
        rest = rest.replacingOccurrences(of: #"(?m)^onay-jetonu: [A-Za-z0-9-]+$"#, with: "", options: .regularExpression).trimmingCharacters(in: jsTrim)
        typed = extra || !rest.isEmpty || lines.trimmingCharacters(in: jsTrim).isEmpty
        deploys = typed ? [] : Set(lines.components(separatedBy: "\n").compactMap(deployToken))
        rest = rest.replacingOccurrences(of: #"(?<![\p{L}\p{N}])sorun yok(?![\p{L}\p{N}])"#, with: " ", options: [.regularExpression, .caseInsensitive]).trimmingCharacters(in: jsTrim)
        let t = trFold(rest)
        phrase = hits(revokePhrase, t); word = hasStopWord(rest); short = t.unicodeScalars.count <= revokeShortMax; stems = approvalStems(approvalWords(t))
    }
    func revokes(_ approval: Set<String>) -> Bool { phrase || (word && (short || stems.contains { approval.contains($0) })) }
}

/// One approval that waits: `sentence` is the whole block (the text that a tap sends), `from` the answer that holds it,
/// `key` its name in that answer (its token, else its sentence), `until` its end (nil: the log has no time), `deploy` the
/// token of a strict live deploy line (its product).
struct Approval: Hashable { let from: Int, sentence: String, key: String, until: Date?; var deploy: String? = nil }
struct ApprovalOffer: Equatable {
    let items: [Approval]
    var sentences: [String] { items.map(\.sentence) }
}
let approvalTTL: TimeInterval = 24 * 3600 // client.js APPROVAL_TTL_MS
/// The approvals of the open chat that still wait, the newest answer first: client.js chatOffer with parseApprovals and
/// turnApprovals, read from the log (one table: test/fixtures/pending-approvals.json). Another message, a newer answer or
/// a new turn ends none. An approval leaves for good when you sent it, a newer block has its token or its sentence, a later
/// message takes it back, or its answer is older than `approvalTTL`. A strict live deploy line also leaves with each
/// message that you type, with a tap on another line for its product, and with a newer block about a live deploy of that
/// product in any form. An answer that a rollback withdrew, one that you stopped and a fork's inherited one give none.
/// `moved`: when the work of the chat moved to another chat (the Mac's movedStore): the answers up to then give none. A
/// move that is still to come (the Mac's clock went back after it) ends none, as on the Mac (endedByMove).
/// ponytail: only the part of the log that this phone loaded; Load earlier brings an older approval.
func chatApprovals(_ events: [J], from: Int = 0, moved: Date? = nil, now: Date = Date()) -> ApprovalOffer? {
    let spans = events.compactMap(rollbackSpan)
    let gone = { (s: Int) in spans.contains { $0.contains(s) } }
    let texts = { (c: Any?) -> String in
        c as? String ?? (c as? [J] ?? []).compactMap { $0["type"] as? String == "text" ? $0["text"] as? String : nil }.joined()
    }
    var turns: [(end: Int?, stopped: Bool, answer: Int?)] = []
    var answers: [(seq: Int, time: Date?, list: [OnayBlock])] = [], said: [(seq: Int, text: String, extra: Bool)] = []
    for e in events {
        guard let seq = e["seq"] as? Int else { continue }
        let d = e["data"] as? J
        switch e["type"] as? String {
        case "turn/start": turns.append((nil, false, nil))
        case "user/message":
            let kind = (d?["source"] as? J)?["kind"] as? String
            if kind == nil || kind == "user" { said.append((seq, texts(d?["content"]), (d?["content"] as? [J] ?? []).contains { $0["type"] as? String != "text" })) }
        case "assistant/message":
            if let i = turns.indices.last, turns[i].end == nil { turns[i].answer = seq }
            let text = texts(dropRepeatedText((d?["message"] as? J)?["content"])) // the Mac's answerText
            // A text that a stop cut is no answer. Fast path: no block without the word.
            guard d?["interrupted"] as? Bool != true, text.range(of: "onay", options: .caseInsensitive) != nil else { continue }
            let list = onayList(text)
            if !list.isEmpty { answers.append((seq, (e["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }, list)) }
        case "turn/end":
            if let i = turns.indices.last, turns[i].end == nil {
                let kind = (d?["reason"] as? J)?["kind"] as? String
                turns[i].end = seq; turns[i].stopped = kind == "aborted" || kind == "interrupted"
            }
        default: break
        }
    }
    let stopped = Set(turns.filter(\.stopped).compactMap(\.answer))
    var out: [Approval] = [], tokens = Set<String>(), sentences = Set<String>(), reads: [Int: SaidRead] = [:]
    for a in answers.reversed() {
        let until = a.time.map { $0 + approvalTTL }
        let before = a.time.map { t in moved.map { t <= $0 && $0 <= now } ?? false } ?? false // before the move; an answer without a time stays, as on the Mac
        if a.seq >= from, !stopped.contains(a.seq), !gone(a.seq), !before, until.map({ $0 > now }) ?? true {
            var seen = Set<String>()
            let blocks = a.list.filter { seen.insert($0.sentence).inserted }.filter { approvable($0.body) }
            for b in blocks.count > 5 ? [] : blocks where !(b.token.map(tokens.contains) ?? false) && !sentences.contains(b.sentence) { // more than five: none, as on the Mac
                let named = b.token.flatMap { t in a.list.allSatisfy { $0.token != t || $0.sentence == b.sentence } ? t : nil }
                let stems = contentStems(b.sentence)
                let left = said.contains { m in
                    guard m.seq > a.seq else { return false }
                    let read = reads[m.seq] ?? SaidRead(m.text, extra: m.extra, known: answers.filter { $0.seq < m.seq }.flatMap(\.list))
                    reads[m.seq] = read
                    return (b.deploy && (read.typed || b.token.map(read.deploys.contains) ?? false)) || read.lines.range(of: b.lines, options: .literal) != nil
                        || named.map { read.lines.range(of: "\nonay-jetonu: \($0)\n", options: .literal) != nil } ?? false || read.revokes(stems)
                }
                if !left { out.append(Approval(from: a.seq, sentence: b.body, key: named.map { "t:\($0)" } ?? "s:\(b.sentence)", until: until, deploy: b.deploy ? b.token : nil)) }
            }
        }
        for b in a.list { if let t = b.token { tokens.insert(t) }; tokens.formUnion(b.replaces); sentences.insert(b.sentence) }
    }
    return out.isEmpty ? nil : ApprovalOffer(items: out)
}
/// Tether's language: Turkish when the Mac's Composer Plus language is Turkish (`/me` `lang`; an older Mac: this iPhone's
/// language), else English. Every word of Tether is in one table, Resources/Localizable.xcstrings (en and tr for each key;
/// test/tether-strings.test.mjs). The views get it as `\.locale` (Root), `String(localized:)` as `uiStrings`.
func isTurkish(macLang: String?, phone: String?) -> Bool { (macLang ?? phone ?? "en").lowercased().hasPrefix("tr") }
func uiLanguage(macLang: String?, phone: String? = Locale.preferredLanguages.first) -> String { isTurkish(macLang: macLang, phone: phone) ? "tr" : "en" }
/// The compiled table of one language (`<lang>.lproj` in the app).
func uiBundle(_ lang: String) -> Bundle { Bundle.main.path(forResource: lang, ofType: "lproj").flatMap { Bundle(path: $0) } ?? .main }
/// The table that `String(localized:)` reads: the main thread sets it when the Mac's language changes (Client.macLang).
/// It starts with the language that the last Mac gave, so a start shows no English first.
/// ponytail: a plain global read without a lock; only the main thread writes it, and a read that races a change gets the
/// old or the new table, both valid.
/// The unit tests run in this app (TEST_HOST): they start in English, not in a Mac language that a manual run saved.
let underTests = NSClassFromString("XCTestCase") != nil
nonisolated(unsafe) var uiStrings = uiBundle(underTests ? "en" : uiLanguage(macLang: UserDefaults.standard.string(forKey: "macLang")))
extension String {
    /// `String(localized: "…")` in Tether: the Mac's language, not the phone's.
    init(localized key: String.LocalizationValue) { self.init(localized: key, bundle: uiStrings) }
}
/// The words of the Approve button (client.js `approve.*`), from the table in the Mac's Composer Plus language.
struct ApproveWords { let button, group, confirm, cancel, hint: String }
func approveWords(macLang: String?, phone: String? = Locale.preferredLanguages.first) -> ApproveWords {
    let b = uiBundle(uiLanguage(macLang: macLang, phone: phone))
    return ApproveWords(button: String(localized: "Approve", bundle: b), group: String(localized: "Approval sentences of this answer", bundle: b),
        confirm: String(localized: "Send this sentence as your message?", bundle: b), cancel: String(localized: "Cancel", bundle: b), hint: String(localized: "Sends the sentence as your message", bundle: b))
}
/// The assistant's name: the same in every language, and no setting changes it (index.js and client.js ASSISTANT_NAME;
/// test/tether-approve.test.mjs checks that they agree).
let assistantName = "Damon"

/// Assistant callouts (Composer Plus `assistantCallouts`): client.js CALLOUT_KINDS and calloutOf. A quote whose first line
/// starts with a marker is a box; `[!DETAILS] <summary>` is a closed section. The rest of the quote is the box's text.
let calloutKinds = ["result", "problem", "approval", "questions", "important", "running", "details"]
private let calloutMark = try! NSRegularExpression(pattern: "^\\[!(\(calloutKinds.joined(separator: "|")))\\](?=[ \\t\\n]|$)", options: .caseInsensitive)
enum MdBlock: Equatable { case part(MdPart), callout(kind: String, title: String, lines: [String]) }
/// The box labels of client.js `callouts.*`, from the table in the Mac's Composer Plus language.
func calloutLabel(_ kind: String, macLang: String?, phone: String? = Locale.preferredLanguages.first) -> String {
    let b = uiBundle(uiLanguage(macLang: macLang, phone: phone))
    switch kind {
    case "result": return String(localized: "Result", bundle: b)
    case "problem": return String(localized: "Problem", bundle: b)
    case "approval": return String(localized: "Approval needed", bundle: b)
    case "questions": return String(localized: "Open questions", bundle: b)
    case "important": return String(localized: "Important", bundle: b)
    case "running": return String(localized: "Still running", bundle: b)
    default: return String(localized: "Details", bundle: b)
    }
}
/// mdParts with each marked quote as one callout (its quote lines without `>`).
func mdCallouts(_ parts: [MdPart]) -> [MdBlock] {
    // `quote`: the last line was a quote line. As on the Mac (calloutOf reads the first text of a quote), only the first
    // line of a quote can hold the marker; the later lines of a box join it.
    var out: [MdBlock] = [], quote = false
    for p in parts {
        guard case .line(let l) = p, case .quote(let s) = mdLine(l) else { out.append(.part(p)); quote = false; continue }
        defer { quote = true }
        if quote {
            if case .callout(let k, let t, let ls)? = out.last { out[out.count - 1] = .callout(kind: k, title: t, lines: ls + [s]) } else { out.append(.part(p)) }
            continue
        }
        let ns = s as NSString
        if let m = calloutMark.firstMatch(in: s, range: NSRange(location: 0, length: ns.length)) {
            let kind = ns.substring(with: m.range(at: 1)).lowercased(), rest = ns.substring(from: m.range.length).trimmingCharacters(in: .whitespaces)
            // A DETAILS summary with an image: the image goes to the section's text (client.js replyParts).
            out.append(kind == "details" && !hasImage(rest) ? .callout(kind: kind, title: rest, lines: []) : .callout(kind: kind, title: "", lines: rest.isEmpty ? [] : [rest]))
        } else { out.append(.part(p)) }
    }
    return out
}

/// Damon reply cards (Composer Plus `assistantReplyCards`): the card's title and its "Senden:" / "For you:" line, ported
/// from client.js `replyParts` (one table for both: test/fixtures/reply-titles.json). The title is the first line before
/// any other text: a heading, a bold start, else its first sentence (at most 200 characters), else the line (cut at 160);
/// a list line, a quote, a code block and other text before it give no title. `onay` blocks, the option list at the end
/// and a `[!DETAILS]` section are not text there (the Mac shows them as buttons and a closed section). `body` is the reply
/// without the title and the For you line: the chat's Markdown draws it, with its Approve and option buttons.
/// `asks`: the reply has a Senden / For you line, also one with an image that stays in the body (client.js `asks`).
struct ReplyHead: Equatable { var title = "", forYou = "", body = ""; var options: [ChatOption] = []; var asks = false }
private let sectionFenceRE = try! NSRegularExpression(pattern: #"^ {0,3}(`{3,}|~{3,})([^\n\r\u2028\u2029]*)$"#)
private let sectionRuleRE = try! NSRegularExpression(pattern: #"^ {0,3}-{3,}[ \t]*$"#)
/// The topics of a reply, one card each (client.js `replySections`, one table: test/fixtures/reply-sections.json): the
/// parts between `---` lines outside a code block or an `onay` block, trimmed, without empty parts.
func replySections(_ text: String) -> [String] {
    var out: [[String]] = [[]], fence: String?
    for line in text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n") {
        let g = wholeMatch(sectionFenceRE, line)
        if fence == nil, let g, let mark = g[1], !(mark.first == "`" && (g[2] ?? "").contains("`")) { fence = mark }
        else if let f = fence, let g, let mark = g[1], mark.first == f.first, mark.count >= f.count, (g[2] ?? "").trimmingCharacters(in: jsTrim).isEmpty { fence = nil }
        else if fence == nil, wholeMatch(sectionRuleRE, line) != nil { out.append([]); continue }
        out[out.count - 1].append(line)
    }
    let parts = out.map { $0.joined(separator: "\n").trimmingCharacters(in: jsTrim) }.filter { !$0.isEmpty }
    return parts.isEmpty ? [text] : parts
}
private let replyHeadingRE = try! NSRegularExpression(pattern: #"^#{1,6}\s+(.+?)\s*#*\s*$"#)
private let replyBoldRE = try! NSRegularExpression(pattern: #"^\s*(\*\*|__)(.+?)\1\s*(.*)$"#)
private let replySentenceRE = try! NSRegularExpression(pattern: #"^(.+?[.!?…])(?=\s|$)\s*(.*)$"#)
private let replyYouRE = try! NSRegularExpression(pattern: #"^\s*(?:[-*+]\s+)?(?:\*\*|__)?(?:senden|for you)(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*?)\s*$"#, options: .caseInsensitive)
private let replyListRE = try! NSRegularExpression(pattern: #"^\s*(?:[-*+]|\d{1,9}[.)])\s"#)
private let replyQuoteRE = try! NSRegularExpression(pattern: #"^ {0,3}> ?(.*)$"#)
private let replyLinkRE = try! NSRegularExpression(pattern: #"\[([^\]]*)\]\([^)]*\)"#)
/// A picture from image bytes, at most `side` points on its longer side (ImageIO thumbnail: a 20 MB image never decodes
/// at full size on the phone). nil for bytes that are no picture.
func downsampled(_ data: Data, side: CGFloat = 1600) -> UIImage? {
    guard let src = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary),
          let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                                                               kCGImageSourceShouldCacheImmediately: true, kCGImageSourceThumbnailMaxPixelSize: side] as CFDictionary) else { return nil }
    return UIImage(cgImage: cg)
}
/// A reply-image answer that stays the same when the phone asks again: the Host's refusals (404, 413, 415) or a 200 that
/// is no picture. A 429 of the gateway's rate limit and other short-lived answers are asked again (review 8).
func lastingRefusal(_ code: Int) -> Bool { [200, 404, 413, 415].contains(code) }
/// One Markdown image of a reply: its alt text and its destination as written.
struct ReplyImage: Equatable { let alt: String, dest: String }
/// index.js `REPLY_IMAGE` (one table: test/fixtures/reply-images.json).
private let replyImageRE = try! NSRegularExpression(pattern: #"!\[([^\[\]\n]*)\]\([ \t]*(?:<([^<>\n]*)>|([^\x00-\x20\x7f()<>]+))(?:[ \t]+"[^"\n]*")?[ \t]*\)"#)
/// A code span (client.js `hasImage`): backtick runs of the same length; an escaped backtick opens none.
private let codeSpanRE = try! NSRegularExpression(pattern: #"(?<![`\\])(`+)(?!`).*?(?<!`)\1(?!`)"#)
private func imageOf(_ m: NSTextCheckingResult, _ ns: NSString) -> ReplyImage {
    let g = { (i: Int) in m.range(at: i).location == NSNotFound ? nil : ns.substring(with: m.range(at: i)) }
    return ReplyImage(alt: g(1) ?? "", dest: g(2) ?? g(3) ?? "")
}
/// The Markdown images of a reply, in order (index.js `replyImages`): the phone asks the Mac for image i of this list
/// (`reply-image`), never for a path.
func replyImages(_ text: String) -> [ReplyImage] {
    let ns = text as NSString
    return replyImageRE.matches(in: text, range: NSRange(location: 0, length: ns.length)).map { imageOf($0, ns) }
}
/// The code spans of a line. ponytail: a line over 10,000 UTF-16 units gets none (security review 4: on many growing
/// backtick runs `codeSpanRE` grows faster than linear, 181k characters took 1.24 s on the main thread). Limit: in such a
/// line an image inside inline code shows as a picture and counts as an image for the title rule. Upgrade: a linear
/// backtick scanner.
private func codeSpans(_ s: String, _ all: NSRange) -> [NSRange] { all.length > 10_000 ? [] : codeSpanRE.matches(in: s, range: all).map(\.range) }
/// The images of one Markdown line outside its code spans, and the line without them (a code span keeps its text).
func lineImages(_ line: String) -> (rest: String, images: [ReplyImage]) {
    guard line.range(of: "![", options: .literal) != nil else { return (line, []) }
    let ns = line as NSString, all = NSRange(location: 0, length: ns.length)
    let code = codeSpans(line, all)
    let hits = replyImageRE.matches(in: line, range: all).filter { m in !code.contains { NSIntersectionRange($0, m.range).length > 0 } }
    guard !hits.isEmpty else { return (line, []) }
    let rest = NSMutableString(string: line)
    for m in hits.reversed() { rest.replaceCharacters(in: m.range, with: "") }
    return (rest as String, hits.map { imageOf($0, ns) })
}
/// client.js `hasImage`: "![" outside inline code (a code span becomes a space).
func hasImage(_ s: String) -> Bool {
    guard s.range(of: "![", options: .literal) != nil else { return false }
    let ns = s as NSString, out = NSMutableString(string: s)
    for r in codeSpans(s, NSRange(location: 0, length: ns.length)).reversed() { out.replaceCharacters(in: r, with: " ") }
    return out.range(of: "![", options: .literal).location != NSNotFound
}
/// client.js `plainText`: links as their text, no `**`, `__` or backticks.
func replyPlain(_ s: String) -> String {
    let ns = s as NSString
    return replyLinkRE.stringByReplacingMatches(in: s, range: NSRange(location: 0, length: ns.length), withTemplate: "$1")
        .replacingOccurrences(of: #"\*\*|__|`"#, with: "", options: .regularExpression).trimmingCharacters(in: jsTrim)
}
func replyHead(_ text: String) -> ReplyHead {
    let lines = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n")
    let blank = { (l: String) in l.trimmingCharacters(in: jsTrim).isEmpty }
    // The lines that are not text on the Mac's card: the closed `onay` blocks (an unclosed one stays text) and the option list.
    var skip = Set<Int>(), fence: (mark: String, onay: Bool, from: Int)?
    for (i, line) in lines.enumerated() {
        let g = fenceLine(line)
        if let f = fence {
            if let g, g.mark.first == f.mark.first, g.mark.count >= f.mark.count, g.info.isEmpty { if f.onay { skip.formUnion(f.from...i) }; fence = nil }
        } else if let g { fence = (g.mark, !g.indented && g.info.lowercased() == "onay", i) }
    }
    // The option list at the end and its heading leave the text (client.js replyParts): the card shows them as the option
    // buttons, or as a plain numbered list while it has none.
    var out = ReplyHead(), opts = Set<Int>()
    out.options = parseOptions(lines.enumerated().filter { !skip.contains($0.offset) }.map(\.element).joined(separator: "\n"))
    if !out.options.isEmpty {
        let at = optionListStart(lines, skip: skip) - 1
        if at >= 0 { opts = Set(at..<lines.count).subtracting(skip); skip.formUnion(opts) }
    }
    // `asks`: the first Senden line came (a second one stays in the body). A Senden line with an image goes to the body but
    // is no text before the title (client.js replyParts `youAt`, reviews 4-7 of the Mac's card images).
    var body: [String] = [], text = false, code = false, asks = false, i = 0
    while i < lines.count {
        let line = lines[i]
        if opts.contains(i) { i += 1; continue }
        if skip.contains(i) { body.append(line); i += 1; continue }
        if hits(optionFenceRE, line) { code.toggle() }
        if !code, groups(replyQuoteRE, line) != nil {
            // A quote: a [!DETAILS] section is closed on the Mac (no text before the title); another quote is text.
            var j = i; var quote: [String] = []
            while j < lines.count, !skip.contains(j), let g = groups(replyQuoteRE, lines[j]) { quote.append(g[1] ?? ""); j += 1 }
            let first = quote.first ?? "", ns = first as NSString
            if let m = calloutMark.firstMatch(in: first, range: NSRange(location: 0, length: ns.length)), ns.substring(with: m.range(at: 1)).lowercased() == "details" {} else { text = true }
            body += lines[i..<j]; i = j; continue
        }
        if !code, !asks, let g = groups(replyYouRE, line), let you = g[1], !replyPlain(you).isEmpty {
            // A Senden line with an image stays in the body, so the image shows.
            asks = true; out.asks = true; if hasImage(you) { body.append(line) } else { out.forYou = replyPlain(you) }
            i += 1; continue
        }
        if out.title.isEmpty, !code, !text, !blank(line), !hits(replyListRE, line) {
            // A title that would hold an image is no title: the line and its image stay in the body; a bold title keeps its
            // title and the image goes to the body (client.js replyParts).
            let heading = groups(replyHeadingRE, line), bold = groups(replyBoldRE, line), sentence = groups(replySentenceRE, line.trimmingCharacters(in: jsTrim))
            let pick = heading?[1] ?? bold?[2] ?? (sentence.flatMap { $0[1] }.flatMap { $0.utf16.count <= 200 ? $0 : nil }) ?? line
            if !hasImage(pick) {
                if let h = heading?[1] { out.title = replyPlain(h) }
                else if let b = bold?[2] { out.title = replyPlain(b); if let rest = bold?[3], !blank(rest) { body.append(rest); text = true } }
                else if let s = sentence, let first = s[1], first.utf16.count <= 200 { out.title = replyPlain(first); if let rest = s[2], !rest.isEmpty { body.append(rest); text = true } }
                else { let one = replyPlain(line); out.title = one.utf16.count > 160 ? String(one.prefix(159)) + "…" : one }
                if !out.title.isEmpty { i += 1; continue }
            }
        }
        if !blank(line) { text = true }
        body.append(line); i += 1
    }
    out.body = body.joined(separator: "\n").replacingOccurrences(of: #"\n{3,}"#, with: "\n\n", options: .regularExpression).trimmingCharacters(in: jsTrim)
    return out
}
/// Options only as buttons (Mac `optionPicks`, 2026-11-23): while the option buttons show under an answer, the answer
/// shows its option heading but not the numbered list (the buttons hold the items). The same list as `parseOptions`.
func dropOptionList(_ text: String) -> String {
    guard !parseOptions(text).isEmpty else { return text }
    let lines = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").components(separatedBy: "\n")
    let at = optionListStart(lines) - 1
    return at < 0 ? text : lines[...at].joined(separator: "\n")
}
/// The option list at the end of `lines` (`parseOptions`' scan: items, indented lines and blank lines; `skip`: lines
/// that are not text, such as a closed `onay` block): the index of its first line, right after the heading.
private func optionListStart(_ lines: [String], skip: Set<Int> = []) -> Int {
    var at = lines.count - 1
    while at >= 0, skip.contains(at) || lines[at].trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || leadingBlank(lines[at]) > 0 || groups(optionItemRE, lines[at]) != nil { at -= 1 }
    return at + 1
}

/// Damon reply cards: the read marks and the pages, ported from client.js (`markReplies`, `replyUnread`, `replyPage`;
/// one table: test/fixtures/reply-read.json). A card's read id is its reply's seq ("12"), or "seq:i" for topic i of a
/// split reply, so each topic is read on its own. The phone keeps its own marks (the Mac keeps its marks in its browser).
struct ReplyCardID: Equatable { let seq: Int; let id: String }
struct ReplyMark: Equatable, Codable { var floor: Int; var read: [String] }
/// The cards of a reply with `parts` topics.
func replyCardIDs(seq: Int, parts: Int) -> [ReplyCardID] { (0..<max(parts, 1)).map { ReplyCardID(seq: seq, id: parts > 1 ? "\(seq):\($0)" : "\(seq)") } }
private func readIdSeq(_ id: String) -> Int { Int(id.split(separator: ":").first ?? "") ?? 0 }
/// A card is unread after the floor while neither its reply (a whole-reply mark reads every topic) nor the card is read.
func replyUnread(_ m: ReplyMark?, _ card: ReplyCardID) -> Bool {
    guard let m else { return false }
    return card.seq > m.floor && !m.read.contains(String(card.seq)) && !m.read.contains(card.id)
}
/// `ids` read: the floor moves up over the replies of `cards` that are read in a row (the reply's seq, or each of its
/// topics), so the list stays short.
func markReplies(_ m: ReplyMark, _ ids: [String], _ cards: [ReplyCardID]) -> ReplyMark {
    var read = m.read; for i in ids where !read.contains(i) { read.append(i) }
    var floor = m.floor
    for s in Set(cards.map(\.seq)).sorted() {
        if s <= floor { continue }
        if !read.contains(String(s)) && !cards.allSatisfy({ $0.seq != s || read.contains($0.id) }) { break }
        floor = s
    }
    return ReplyMark(floor: floor, read: read.filter { readIdSeq($0) > floor }.sorted { (readIdSeq($0), $0) < (readIdSeq($1), $1) })
}
/// Load earlier (Mac, 2026-11-26): first the cards of the newest `replyPageSize` replies, and every unread card among
/// the newest `replyMax` replies; each tap adds `replyPageSize` older replies. `cut`: the oldest seq shown; `held`: an
/// unread card holds the cut below the floor (the view keeps `cut` as its floor, so the card stays after you read it);
/// `older`: Load earlier has more; `next`: the floor after one more tap; `more`: the replies past the cap (always 0 on
/// the phone; kept for the shared table).
let replyPageSize = 8, replyMax = 40
struct ReplyPage: Equatable { var cut: Int; var held: Bool; var older: Bool; var next: Int?; var more: Int }
/// `max`: no cap on the phone, because it pages on through dsh's history (Client.loadOlder) and has no other place for
/// older replies; the Mac caps at `replyMax` (its older replies are in the hidden chat), which the shared table checks.
func replyPage(_ cards: [ReplyCardID], floor: Int? = nil, unread: (ReplyCardID) -> Bool = { _ in false }, max cap: Int = .max) -> ReplyPage {
    let all = Set(cards.map(\.seq)).sorted(by: >), seqs = Array(all.prefix(cap))
    let base = min(floor ?? .max, seqs.count >= replyPageSize ? seqs[replyPageSize - 1] : .min)
    let low = seqs.last ?? .max
    let cut = max(low, ([base] + cards.filter { $0.seq >= low && unread($0) }.map(\.seq)).min() ?? base)
    let n = seqs.filter { $0 >= cut }.count
    return ReplyPage(cut: cut, held: cut < base, older: n < seqs.count, next: seqs.isEmpty ? nil : seqs[min(n + replyPageSize, seqs.count) - 1], more: all.count - seqs.count)
}
/// A Damon card row: a reply that is not only `[quiet]` and that no stop cut (client.js replyCardsOf: settled steps only),
/// or an error line.
func isCardLine(_ l: Line) -> Bool { l.kind == .error || (l.kind == .assistant && !l.interrupted && !quietReply(l.text)) }
/// The cards of the Damon chat's lines, in time order: one per topic of a reply (`replySections`), one per error line.
/// A line without a seq (a live session error) has no card id: it is never unread and always shows.
func replyCards(_ t: [Line]) -> [ReplyCardID] {
    t.flatMap { l -> [ReplyCardID] in
        guard let s = l.seq, isCardLine(l) else { return [] }
        return l.kind == .error ? [ReplyCardID(seq: s, id: "\(s)")] : replyCardIDs(seq: s, parts: replySections(l.text).count)
    }
}
/// The cards of the shown rows: the lines that a folded turn hides are no cards (no New mark, no count, no page cut).
func replyCards(_ rows: [ChatRow]) -> [ReplyCardID] { replyCards(rows.compactMap { if case .line(let l) = $0 { l } else { nil } }) }
/// `replyCards` of the shown rows, kept while they are the same rows (the Mac's `replySig`): the rows only grow at the
/// end, fold, or are made again with new ids (a rebuild), so the count and the first and last ids name them.
final class ReplyCardCache {
    private var key: (Int, UUID?, UUID?)?, value: [ReplyCardID] = []
    func cards(_ rows: [ChatRow]) -> [ReplyCardID] {
        let k = (rows.count, rows.first?.id, rows.last?.id)
        if let key, key == k { return value }
        key = k; value = replyCards(rows); return value
    }
}
/// `damonShownLines` of the same transcript, kept: a streaming token redraws the chat without scanning the whole log
/// again (it can be tens of MB). The version counts every change of the transcript (also an output set in place), so a
/// stale list can never show; the flags are the settings that change the list.
final class DamonLinesCache {
    private var key: (Int, Bool, Bool)?, value: [Line] = []
    func lines(_ t: [Line], version: Int, messagesOnly: Bool, chatShown: Bool) -> [Line] {
        let k = (version, messagesOnly, chatShown)
        if let key, key == k { return value }
        key = k; value = damonShownLines(t, messagesOnly: messagesOnly, chatShown: chatShown); return value
    }
}
/// Load earlier: the rows from the first card at or after seq `cut`, with the rows just before it (its question and
/// steps, back to the previous card). A finished turn keeps its rows together from its summary row: an opened turn
/// (Assistant messages only off) shows its earlier texts as cards too, and its summary row must stay to fold it again.
/// So the rows can start below `cut` (also for a running turn without a question: from the turn before it); Load
/// earlier counts from the first card that shows (`firstCardSeq`).
func rowsFrom(_ rows: [ChatRow], cut: Int) -> [ChatRow] {
    let card = { (r: ChatRow) -> Line? in if case .line(let l) = r, isCardLine(l), l.seq != nil { return l }; return nil }
    guard var at = rows.firstIndex(where: { card($0).map { $0.seq! >= cut } ?? false }) else { return rows }
    let edge = rows[..<at].lastIndex { r in if case .turn = r { return true }; if case .line(let l) = r { return l.kind == .user }; return false }
    if let edge, case .turn = rows[edge] { at = edge }
    while at > 0, card(rows[at - 1]) == nil { at -= 1 }
    return Array(rows[at...])
}
/// The seq of the oldest card in `rows` (rows are in time order).
func firstCardSeq(_ rows: [ChatRow]) -> Int? { rows.lazy.compactMap { if case .line(let l) = $0, isCardLine(l) { l.seq } else { nil } }.first }

/// Copy session link: dsh's session URI. Pasted into another chat, dsh attaches that chat as read-only context.
func sessionLink(_ id: String) -> String {
    let json = (try? JSONSerialization.data(withJSONObject: [id], options: [.withoutEscapingSlashes])).map { String(decoding: $0.dropFirst().dropLast(), as: UTF8.self) } ?? "\"\(id)\""
    return "dsh-session:" + Data(json.utf8).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
}

/// Copy message link: the session link and the message's event seq, `dsh-session:<payload>#<seq>` (client.js messageLink).
func messageLink(_ sessionId: String, _ seq: Int) -> String { sessionLink(sessionId) + "#\(seq)" }
/// The session id in a session link's payload; nil unless dsh writes exactly this payload for that id.
private func linkedSession(_ payload: String) -> String? {
    var b = payload.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    b += String(repeating: "=", count: (4 - b.count % 4) % 4)
    guard let d = Data(base64Encoded: b), let id = (try? JSONSerialization.jsonObject(with: d, options: .fragmentsAllowed)) as? String,
          !id.isEmpty, sessionLink(id) == "dsh-session:" + payload else { return nil }
    return id
}
// A seq ends at a character that is not a word character, "#" or a decimal part ("#1." at the end of a sentence counts).
private let messageLinkRE = try! NSRegularExpression(pattern: #"dsh-session:([A-Za-z0-9_-]+)#([0-9]{1,15})(?![\w#]|\.[0-9])|@(session-[A-Za-z0-9-]{1,100})#([0-9]{1,15})(?![\w#]|\.[0-9])"#)
/// The message links in a text: the link as copied (`dsh-session:<payload>#<seq>`, canonical payload only) and the form
/// that dsh keeps after it sends the message (`@session-<id>#<seq>`). The same forms as client.js messageLinkRule.
func parseMessageLink(_ text: String) -> [(range: Range<String.Index>, sessionId: String, seq: Int)] {
    messageLinkRE.matches(in: text, range: NSRange(text.startIndex..., in: text)).compactMap { m in
        let group = { (i: Int) in Range(m.range(at: i), in: text).map { String(text[$0]) } }
        guard let r = Range(m.range, in: text) else { return nil }
        if let id = group(3), let seq = group(4).flatMap({ Int($0) }) { return (r, id, seq) }
        guard let id = group(1).flatMap(linkedSession), let seq = group(2).flatMap({ Int($0) }) else { return nil }
        return (r, id, seq)
    }
}
/// Open a message link: the shown row nearest before the message (the message itself when it shows). A message in a
/// folded turn or a step group lands on an earlier row that shows.
func jumpTarget(_ rows: [ChatRow], seq: Int) -> UUID? {
    rows.compactMap { r -> (id: UUID, seq: Int)? in
        if case .line(let l) = r, let s = l.seq, s <= seq { return (l.id, s) }
        return nil
    }.max { $0.seq < $1.seq }?.id
}
/// A request to scroll the open chat to a message (Copy message link → Open message).
struct Jump: Equatable { let sessionId: String; let seq: Int; var id = UUID() }

/// Branch badge: the `branches` map of `/plus/branches` (`{on, branches: {sessionId: name}}`); off on the Mac = none.
func sessionBranches(_ o: J) -> [String: String] {
    guard o["on"] as? Bool == true, let b = o["branches"] as? J else { return [:] }
    return b.compactMapValues { v in (v as? String).flatMap { $0.isEmpty ? nil : String($0.prefix(200)) } }
}
/// The pill of one chat row: only in "In one list"; by project the chat is already under its folder, as on the Mac.
func rowBranch(_ branches: [String: String], _ id: String, oneList: Bool) -> String? { oneList ? branches[id] : nil }
/// Find in chat: text folded for matching, as on the Mac (case, accents, Turkish dotless ı).
func findFold(_ s: String) -> String { s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).replacingOccurrences(of: "ı", with: "i") }
/// Find in chat: the shown rows that hold `query` (your messages and the answers that the screen shows; folded steps and
/// earlier pages that are not loaded are not searched), top to bottom, with the number of matches in each.
func findRows(_ rows: [ChatRow], query: String) -> [(id: UUID, count: Int)] {
    let q = findFold(query.trimmingCharacters(in: .whitespacesAndNewlines))
    guard !q.isEmpty else { return [] }
    return rows.compactMap { r in
        guard case .line(let l) = r, l.kind == .user || l.kind == .assistant else { return nil }
        let n = findFold(l.text).components(separatedBy: q).count - 1
        return n > 0 ? (l.id, n) : nil
    }
}

/// Changes panel: the query of a `changes` or `diff` call. `ws` hides the changes in whitespace only (git diff -w).
/// `pending` (mode "pending"): two branch refs, the files that `ref` brings into `target`.
func changesQuery(_ sessionId: String, mode: String, ws: Bool, commit: String? = nil, path: String? = nil,
                  pending: (ref: String, target: String)? = nil) -> [String: String] {
    var q = ["sessionId": sessionId, "mode": mode]
    if ws { q["ws"] = "1" }
    if let commit { q["commit"] = commit }
    if let pending { q["ref"] = pending.ref; q["target"] = pending.target }
    if let path { q["path"] = path }
    return q
}

/// Mark all as read: the chats of one project (its workspace's session ids) that show the green dot.
func unreadIn(_ ids: [String], finished: Set<String>) -> [String] { ids.filter(finished.contains) }

/// Plan mode: dsh's `plan` projection. A pending switch flips the host value (as dsh's own plan chip reads it).
func planOn(_ plan: J?) -> Bool {
    guard let plan, let active = plan["active"] as? Bool else { return false }
    return plan["pending"] as? Bool == true ? !active : active
}
/// The plan button on a draft: a leading `/plan` goes away, else `/plan ` comes first (not `/planning`).
func planToggled(_ draft: String) -> String {
    guard let r = draft.range(of: #"^/plan(?=$|\s)[ \t]?"#, options: .regularExpression) else { return "/plan " + draft }
    return String(draft[r.upperBound...])
}
/// New branch: the message of a `/plan <message>` draft (the branch chat starts in plan mode); nil for any other draft
/// and for `/plan off`. A bare `/plan` gives "".
func planMessage(_ draft: String) -> String? {
    guard draft.range(of: #"^/plan(?=$|\s)"#, options: .regularExpression) != nil else { return nil }
    let rest = planToggled(draft).trimmingCharacters(in: .whitespacesAndNewlines)
    return rest == "off" ? nil : rest
}

/// Queue reorder: dsh has no "move", so a move rewrites the texts of the rows between the two places, from the last
/// row up (the first row may start to send at any moment). Each change is (row index, new text, old text).
func queueMove(_ texts: [String?], from: Int, to: Int) -> [(row: Int, next: String, prev: String)]? {
    guard from != to, texts.indices.contains(from), texts.indices.contains(to),
          texts[min(from, to)...max(from, to)].allSatisfy({ $0 != nil }) else { return nil }
    var order = Array(texts.indices)
    order.insert(order.remove(at: from), at: to)
    return texts.indices.reversed().compactMap { i in order[i] == i ? nil : (i, texts[order[i]]!, texts[i]!) }
}

/// The summary row of a finished turn, as in DSH desktop. A failed or stopped turn does not fold (`failed`).
func turnLine(reason: String?, start: Date?, end: Date?) -> Line {
    switch reason {
    case "aborted", "interrupted": return Line(kind: .turn, text: String(localized: "Stopped"), failed: true)
    case "error": return Line(kind: .turn, text: String(localized: "Failed"), failed: true)
    default:
        guard let start, let end else { return Line(kind: .turn, text: String(localized: "Completed")) }
        let t = max(1, Int(end.timeIntervalSince(start))), h = t / 3600
        let d = (h > 0 ? "\(h)h " : "") + (t >= 60 ? "\(t / 60 % 60)m " : "") + "\(t % 60)s"
        return Line(kind: .turn, text: String(localized: "Completed in \(d)"))
    }
}

/// The project of a chat folder in a notification, as the Mac's push names it: a branch folder
/// `<repo>/.worktrees/<name>` is its repository, else dsh's project title, else the folder name.
func projectName(_ cwd: String, _ workspaces: [Workspace]) -> String {
    var folder = cwd
    while folder.count > 1, folder.hasSuffix("/") { folder.removeLast() }
    let parent = (folder as NSString).deletingLastPathComponent
    if (parent as NSString).lastPathComponent == ".worktrees" { return ((parent as NSString).deletingLastPathComponent as NSString).lastPathComponent }
    return workspaces.first { $0.path == folder }?.title ?? (folder as NSString).lastPathComponent
}

/// The agent's last reply in the last turn of a transcript (Turn finished), or "" when that turn has none.
func lastReply(_ transcript: [Line]) -> String {
    for l in transcript.reversed() {
        if l.kind == .user { break }
        if l.kind == .assistant, !l.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return l.text }
    }
    return ""
}

/// A turn end with nothing to say gives no Turn finished notification: the turn completed (`reason` kind) and its reply,
/// spaces trimmed, is empty or only `[quiet]` (any case). dsh refuses an empty reply, so the Assistant writes `[quiet]`
/// for routine news (the Mac's push skips it too: `quietTurn` in index.js). A turn that failed, stopped or hit the token
/// limit still notifies: for the open chat a failure has no other alert (sessionError only adds a chat line).
func quietTurn(reply: String, reason: String?) -> Bool {
    guard reason == "completed" else { return false }
    return reply.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || quietReply(reply)
}
/// The Damon chat in card mode (the Mac's chat hidden behind its reply cards): only cards stay; your own messages and
/// the turn and step rows go. The Mac's "Show the chat" toggle shows them all instead (`chatShown` in the view).
func cardModeLines(_ t: [Line]) -> [Line] { t.filter { isCardLine($0) } }
/// The Damon chat's lines: cards only while the chat is hidden (card mode), the whole chat when it is shown.
func damonShownLines(_ t: [Line], messagesOnly: Bool, chatShown: Bool) -> [Line] {
    let lines = shownLines(t, messagesOnly: messagesOnly)
    return chatShown ? lines : cardModeLines(lines)
}
/// A reply that is only `[quiet]` (spaces trimmed, any case): the views hide it (index.js quietReply, client.js quietText;
/// one table: test/fixtures/quiet-replies.json).
func quietReply(_ text: String) -> Bool {
    text.trimmingCharacters(in: .whitespacesAndNewlines).caseInsensitiveCompare("[quiet]") == .orderedSame
}
/// The chat's lines as the phone shows them: the Assistant chat's messages only (`botLines`) when asked, and never an
/// assistant reply that is only `[quiet]` (the Mac's views hide it too, with or without that setting).
func shownLines(_ t: [Line], messagesOnly: Bool) -> [Line] {
    (messagesOnly ? botLines(t) : t).filter { !($0.kind == .assistant && quietReply($0.text)) }
}
/// Damon's reply while it streams (2026-11-27): true while its text (spaces trimmed, any case) can still become only
/// `[quiet]`, so the live row does not show `[quiet]` before botLines hides the reply. The Mac's cards show no streaming text.
func quietStart(_ text: String) -> Bool { "[quiet]".hasPrefix(text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()) }
/// The prompts of Damon's turns (the Mac's DAMON_PROMPTS): yours, a schedule, Assistant news, a subagent's notice that dsh
/// steers into the running turn, and the hidden notes of Get summary, Continue and Resume.
let damonPrompts: Set<String> = ["user", "schedule", "composer-plus-assistant-news", "subagent-settled", "agent-message",
                                 "composer-plus-status-summary", "composer-plus-continue", "composer-plus-resume"]
/// The words of Damon's Turn finished for its newest turn, or nil for none: the Mac's damonPushWords (index.js; one table:
/// test/fixtures/quiet-replies.json `push` and `steered`). The turn is cut into parts at each prompt that comes into the
/// running turn. The part of a message that you typed into a turn that you did not open answers you: its newest text that
/// does not start or end with `[quiet]`. Another part: nil when its last text starts or ends with `[quiet]`; the turn's
/// last text decides too while its newest message has a tool call or when your next message cut it (2026-11-24). Else its
/// newest text: a part that starts with `[quiet]` and ends with a real answer (its card) gives that answer (2026-11-27). A
/// partial text that a stop cut (`interrupted`) does not count. Completed: the newest part's words, else nil. Failed: nil
/// (the DSH error alert tells it). Stopped: those words or "".
func damonWords(_ events: [J], reason: String?) -> String? {
    let shown = withoutRolledBack(events)
    let start = shown.lastIndex { $0["type"] as? String == "turn/start" }.map { $0 + 1 } ?? 0
    var parts: [(typed: Bool, texts: [String], done: Bool)] = [(false, [], false)], last: String?, opened: String?
    for e in shown[start...] {
        let type = e["type"] as? String, data = e["data"] as? J, kind = (data?["source"] as? J)?["kind"] as? String
        if type == "user/message", let kind, damonPrompts.contains(kind) {
            if opened == nil { opened = kind } else {
                if kind == "user" { parts[parts.count - 1].done = false } // your new message: judged with the turn's end
                parts.append((kind == "user" && opened != "user", [], false))
            }
        } else if type == "assistant/message", data?["interrupted"] as? Bool != true {
            let content = (data?["message"] as? J)?["content"]
            let s = contentText(dropRepeatedText(content), imageMarker: false).trimmingCharacters(in: .whitespacesAndNewlines)
            let tool = (content as? [J])?.contains { $0["type"] as? String == "tool-call" } ?? false
            if !s.isEmpty || tool { parts[parts.count - 1].done = !tool } // a reasoning-only step changes nothing
            if !s.isEmpty { parts[parts.count - 1].texts.append(s); last = s }
        }
    }
    let mark = { (t: String?) in t?.range(of: #"^\[quiet\]|\[quiet\]$"#, options: [.regularExpression, .caseInsensitive]) != nil }
    let words = parts.reversed().lazy.compactMap { p -> String? in
        p.typed ? p.texts.last { !mark($0) }
            : p.texts.isEmpty || mark(p.texts.last) || (!p.done && mark(last)) ? nil : p.texts.last
    }.first
    if reason == "completed" { return words }
    return reason == "error" ? nil : words ?? ""
}
/// A dsh scheduled delivery that is a reminder: `[SCHEDULE REMINDER]` with a `reminder_prompt_json` line, or a recurring
/// `[SCHEDULE REMINDER BATCH]` with a `reminders_json` line, whose reminder prompt starts with "Hatırlatma" (Furkan's rule,
/// 2026-12-15). The Mac's reminderDelivery (index.js; one table: test/fixtures/reminder-deliveries.json).
func reminderDelivery(_ text: String) -> Bool {
    let lines = text.components(separatedBy: "\n")
    let line = { (head: String) in lines.first { $0.hasPrefix(head) }.map { Data($0.dropFirst(head.count).utf8) } }
    var prompts: [Any] = []
    if lines.first == "[SCHEDULE REMINDER]", let d = line("reminder_prompt_json: "),
       let p = try? JSONSerialization.jsonObject(with: d, options: .fragmentsAllowed) { prompts = [p] }
    else if lines.first == "[SCHEDULE REMINDER BATCH]", let d = line("reminders_json: "),
            let a = (try? JSONSerialization.jsonObject(with: d)) as? [Any] { prompts = a.compactMap { ($0 as? J)?["reminder_prompt"] } }
    return prompts.contains { ($0 as? String)?.hasPrefix("Hatırlatma") == true }
}
/// Damon's newest turn has a reminder delivery (a scheduled prompt that reminderDelivery takes): its alert is a reminder.
/// The Mac's reminderRun, for the turn that ends (the phone alerts per turn). Accepted difference (review round 1,
/// 2026-12-16): the Mac scans its whole run, this only the newest turn; when a queued news turn follows a reminder
/// in the same run, the Mac pushes Reminder and a local alert here says Turn finished. The reminder's own turn alerts
/// as a reminder on both paths.
func reminderTurn(_ events: [J]) -> Bool {
    let start = events.lastIndex { $0["type"] as? String == "turn/start" }.map { $0 + 1 } ?? 0
    return events[start...].contains { e in
        let d = e["data"] as? J
        guard e["type"] as? String == "user/message", (d?["source"] as? J)?["kind"] as? String == "schedule" else { return false }
        // The Mac's textBlocks: the text blocks, joined without a separator.
        return reminderDelivery((d?["content"] as? [J] ?? []).compactMap { $0["type"] as? String == "text" ? $0["text"] as? String : nil }.joined())
    }
}
/// The plain text of a notification: the first line that says something, without Markdown; a code span keeps its text, `__`
/// is bold only at word edges, only known HTML tags go; an `onay` block alone is `approval`. The gateway's pushText (one
/// table: test/fixtures/push-text.json). Lines end only at `\n`, `\r\n` and `\r` (as on the Mac); each is cut to 2000
/// code points first (the gateway's PUSH_LINE), so a long line costs no time.
func pushText(_ text: String, approval: String) -> String {
    var fence = "", onay = false
    let sub = { (s: String, p: String, t: String) in s.replacingOccurrences(of: p, with: t, options: [.regularExpression, .caseInsensitive]) }
    let html = #"</?(?:a|b|i|u|s|em|strong|br|p|div|span|code|pre|sub|sup|small|kbd|mark|del|ins|img|hr|details|summary|h[1-6]|ul|ol|li|blockquote)\b(?:\s[^<>]*)?/?>"#
    let codeSpan = try! NSRegularExpression(pattern: #"(`+)(.+?)\1"#)
    // VT, FF, NEL and BOM are spaces first: JS and Swift (ICU) read them differently.
    for raw in sub(sub(text, #"[\u000b\u000c\u0085\ufeff]"#, " "), "\r\n?", "\n").components(separatedBy: "\n") {
        let t = String(String.UnicodeScalarView(raw.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.prefix(2000)))
            .replacingOccurrences(of: "\u{E000}", with: "").replacingOccurrences(of: "\u{E001}", with: "")
        let f = t.range(of: #"^(`{3,}|~{3,})\s*[^\s`]*"#, options: .regularExpression).map { String(t[$0]) }
        let mark = f.map { m in String(m.prefix { $0 == m.first }) }
        let info = f.map { m in String(m.drop { $0 == m.first }).trimmingCharacters(in: .whitespacesAndNewlines) } ?? ""
        if !fence.isEmpty { if let mark, mark.first == fence.first, mark.count >= fence.count, info.isEmpty { fence = "" }; continue }
        if let mark { fence = mark; if info.lowercased() == "onay" { onay = true }; continue }
        var s = sub(sub(t, #"^(?:>\s*)+"#, ""), #"^\[quiet\]"#, "").trimmingCharacters(in: .whitespacesAndNewlines)
        if s.range(of: #"^\[!details\]"#, options: [.regularExpression, .caseInsensitive]) != nil { continue }
        s = sub(s, #"^\[![a-z]+\]"#, "").trimmingCharacters(in: .whitespacesAndNewlines)
        if s.range(of: #"^(?:[-*_]\s*){3,}$"#, options: .regularExpression) != nil { continue } // before a list mark takes its `*`
        s = sub(sub(sub(s, #"^#{1,6}\s+"#, ""), #"^(?:[-*+]|\d{1,3}[.)])\s+"#, ""), #"^\[[ xX]\]\s+"#, "")
        // Code spans wait in placeholders, so no other rule changes their text (`mcp__aiproxy__bash`, `Promise<void>`).
        var code: [String] = [], out = "", at = 0
        let ns = s as NSString
        for m in codeSpan.matches(in: s, range: NSRange(location: 0, length: ns.length)) {
            out += ns.substring(with: NSRange(location: at, length: m.range.location - at)) + "\u{E000}\(code.count)\u{E001}"
            code.append(ns.substring(with: m.range(at: 2))); at = NSMaxRange(m.range)
        }
        s = out + ns.substring(from: at)
        for (p, r) in [(#"!\[[^\]]*\]\([^)]*\)"#, ""), (#"<((?:https?|mailto):[^>\s]+)>"#, "$1"), (#"\[([^\]]+)\]\([^)]*\)"#, "$1"),
                       (html, ""), (#"\*\*(?=\S)(.+?)(?<=\S)\*\*"#, "$1"), (#"(^|[^A-Za-z0-9_])__(?=\S)(.+?)(?<=\S)__(?![A-Za-z0-9_])"#, "$1$2"),
                       (#"~~(?=\S)(.+?)(?<=\S)~~"#, "$1"), (#"(^|[^A-Za-z0-9_*])\*(?=\S)([^*]+?)(?<=\S)\*(?![A-Za-z0-9_*])"#, "$1$2"),
                       (#"(^|[^A-Za-z0-9_])_(?=\S)([^_]+?)(?<=\S)_(?![A-Za-z0-9_])"#, "$1$2")] { s = sub(s, p, r) }
        for (i, c) in code.enumerated() { s = s.replacingOccurrences(of: "\u{E000}\(i)\u{E001}", with: c) }
        s = sub(s, #"\s+"#, " ").trimmingCharacters(in: .whitespacesAndNewlines)
        if !s.isEmpty { return s }
    }
    return onay ? approval : ""
}
/// A notification's title: what happened (`pushText`), else the event's own word. One rule with the Mac's gateway push,
/// which also shows no Mac or project line (Furkan, 2026-12-07).
func alertTitle(_ event: String, _ detail: String) -> String {
    let text = pushText(detail, approval: String(localized: "cards.onay", defaultValue: "Approval waits", bundle: uiStrings))
    return text.isEmpty ? event : text
}

/// One row of the chat as DSH desktop shows it.
enum ChatRow: Identifiable {
    case line(Line)
    /// Thinking and tool calls in a row, folded into one line. `live`: the step that runs now.
    case steps([Line], live: Bool)
    /// A finished turn's summary row above its content; a foldable turn shows only this row and its answer.
    case turn(Line, foldable: Bool)
    var id: UUID {
        switch self {
        case .line(let l), .turn(let l, _): l.id
        case .steps(let ls, _): ls[0].id
        }
    }
}

/// The chat in DSH desktop's shape. A finished turn folds to its summary and its last answer until the user opens it
/// (`open`: ids of the turn rows the user opened); a failed or stopped turn stays open.
func chatRows(_ t: [Line], open: Set<UUID>, running: Bool) -> [ChatRow] {
    var rows: [ChatRow] = [], chunk: [Line] = []
    func flush(end: Line?, live: Bool) {
        let answer = end == nil ? nil : chunk.last { $0.kind == .assistant }?.id
        let process = chunk.contains { $0.id != answer }
        if let end, !chunk.isEmpty { rows.append(.turn(end, foldable: process && !end.failed)) }
        let folded = end.map { !$0.failed && process && !open.contains($0.id) } ?? false
        var steps: [Line] = []
        for l in chunk where !folded || l.id == answer {
            if l.kind == .reasoning || l.kind == .tool { steps.append(l); continue }
            if !steps.isEmpty { rows.append(.steps(steps, live: false)); steps = [] }
            rows.append(.line(l))
        }
        if !steps.isEmpty { rows.append(.steps(steps, live: live)) }
        chunk = []
    }
    for l in t {
        switch l.kind {
        case .user: flush(end: nil, live: false); rows.append(.line(l))
        case .turn: flush(end: l, live: false)
        default: chunk.append(l)
        }
    }
    flush(end: nil, live: running)
    return rows
}

/// DSH desktop's kinds of work (its process-activity map): which kind a tool call is.
func stepKind(_ tool: String) -> String {
    switch tool {
    case "read": "read"
    case "read_image": "readImage"
    case "grep", "glob": "search"
    case "write": "write"
    case "edit", "apply_patch": "edit"
    case "bash", "pwsh", "exec_command", "write_stdin": "commands"
    case "run_code": "code"
    case "web_search": "webSearch"
    case "web_fetch": "webFetch"
    case "todo_write", "create_goal", "update_goal", "get_goal": "plan"
    case "ask_user_question", "request_user_input": "questions"
    default: tool.hasSuffix("_inspect") ? "search" : tool.hasPrefix("terminal_") ? "commands"
        : tool == "subagent" || tool.hasPrefix("subagent_") ? "subagents" : "tools"
    }
}
// String.LocalizationValue literals: the build puts them in Localizable.xcstrings; stepText reads them in the Mac's language.
private let stepDone: [String: String.LocalizationValue] = ["thinking": "Analysis completed", "read": "Read files", "readImage": "Read images", "write": "Wrote files",
    "search": "Searched code", "edit": "Edited files", "commands": "Ran commands", "code": "Ran code", "webSearch": "Searched the web",
    "webFetch": "Visited web pages", "subagents": "Coordinated subagents", "plan": "Updated the plan", "questions": "Asked questions", "tools": "Called tools"]
private let stepLive: [String: String.LocalizationValue] = ["thinking": "Analyzing the request", "read": "Reading files", "readImage": "Reading images", "write": "Writing files",
    "search": "Searching code", "edit": "Editing files", "commands": "Running commands", "code": "Running code", "webSearch": "Searching the web",
    "webFetch": "Visiting web pages", "subagents": "Coordinating subagents", "plan": "Updating the plan", "questions": "Waiting for your action", "tools": "Calling tools"]
private func stepText(_ table: [String: String.LocalizationValue], _ k: String) -> String { String(localized: table[k] ?? table["tools"]!) }

/// A step group's title and its kind of work, as in DSH desktop. Done: the three most frequent kinds ("Read files and
/// searched code"). Live: what runs now and on what ("Running commands · npm test").
func stepsTitle(_ lines: [Line], live: Bool) -> (title: String, kind: String) {
    if live {
        guard let l = lines.last, l.kind == .tool, l.output == nil else { return (stepText(stepLive, "thinking"), "thinking") }
        let k = stepKind(l.tool ?? "")
        // ponytail: the detail is the tool row's text without the name; a call with no known main argument shows JSON.
        let detail = String(l.text.dropFirst((l.tool ?? "").count)).trimmingCharacters(in: .whitespaces)
        return (stepText(stepLive, k) + (detail.isEmpty ? "" : " · " + detail), k)
    }
    var counts: [(kind: String, n: Int)] = []
    for l in lines where l.kind == .tool {
        let k = stepKind(l.tool ?? "")
        if let i = counts.firstIndex(where: { $0.kind == k }) { counts[i].n += 1 } else { counts.append((k, 1)) }
    }
    // most calls first; a tie keeps the order of first use
    let ranked = counts.enumerated().sorted { ($0.element.n, -$0.offset) > ($1.element.n, -$1.offset) }.map(\.element.kind)
    let labels = ranked.prefix(3).map { stepText(stepDone, $0) }
    guard let first = labels.first else { return (stepText(stepDone, "thinking"), "thinking") }
    let rest = labels.dropFirst().map { $0.prefix(1).lowercased() + $0.dropFirst() }
    let title = rest.count == 1 ? String(localized: "\(first) and \(rest[0])")
        : ([first] + rest).joined(separator: ", ") + (ranked.count > 3 ? String(localized: ", etc.") : "")
    return (title, ranked[0])
}

/// Regenerate: the user message that produced `id` (nearest user row above it).
func promptLine(before id: UUID, in t: [Line]) -> Line? {
    guard let i = t.firstIndex(where: { $0.id == id }) else { return nil }
    return t[..<i].last { $0.kind == .user }
}

/// Retry for a failed turn: only the transcript's last line, and only when it is an error, offers re-sending its prompt.
func retryPrompt(for id: UUID, in t: [Line]) -> Line? {
    guard let last = t.last(where: { $0.kind != .turn }), last.id == id, last.kind == .error else { return nil }
    return promptLine(before: id, in: t)
}

/// True when no user prompt follows the line, i.e. it belongs to the turn in flight.
func inCurrentTurn(_ id: UUID, in t: [Line]) -> Bool {
    guard let i = t.firstIndex(where: { $0.id == id }) else { return false }
    return !t[(i + 1)...].contains { $0.kind == .user }
}

/// Approval sheet: the pending tool call's summary and arguments, so the user sees what they allow (matched by callId).
func approvalCall(_ req: J, in t: [Line]) -> Line? {
    guard let cid = req["callId"] as? String else { return nil }
    return t.last { $0.kind == .tool && $0.callId == cid }
}

/// Share conversation: user/assistant turns as Markdown, the same shape as the Mac's "Export as Markdown" (a `## You` or
/// `## Assistant` section per message; replies in a row join; an open code fence is closed). Tool, reasoning and error
/// rows are left out.
func transcriptMarkdown(_ t: [Line], title: String) -> String {
    var sections: [(user: Bool, text: String)] = []
    for l in t where l.kind == .user || l.kind == .assistant {
        let text = l.text.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.isEmpty { continue }
        let user = l.kind == .user
        if !user, let last = sections.last, !last.user { sections[sections.count - 1].text += "\n\n" + text } else { sections.append((user, text)) }
    }
    let head = title.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    let body = sections.flatMap { ["## " + ($0.user ? "You" : "Assistant"), closeFences($0.text)] }
    return (["# " + (head.isEmpty ? "Chat" : head)] + body).joined(separator: "\n\n") + "\n"
}

/// Close a code fence that the text leaves open (CommonMark: 3+ backticks or tildes; the closer is the same character, at
/// least as long, with no info string), as the Mac's export does.
func closeFences(_ text: String) -> String {
    var open: String?
    // `\.isNewline`: Swift keeps "\r\n" as one Character, so splitting on "\n" alone would miss CRLF lines.
    for line in text.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline) {
        var s = Substring(line); var pad = 0
        while s.first == " ", pad < 3 { s = s.dropFirst(); pad += 1 }
        guard let c = s.first, c == "`" || c == "~" else { continue }
        let run = s.prefix { $0 == c }
        guard run.count >= 3 else { continue }
        let info = s.dropFirst(run.count)
        if let o = open {
            if o.first == c, run.count >= o.count, info.trimmingCharacters(in: .whitespaces).isEmpty { open = nil }
        } else if !(c == "`" && info.contains("`")) { open = String(run) }
    }
    return open.map { text + "\n" + $0 } ?? text
}

/// Feature ideas: the fixed focus topics under the focus field (the same six as on the Mac).
let focusPresets = ["Performance", "Accessibility", "Tests", "Security", "Usability", "Documentation"]
/// The shown name of a focus preset; the chip writes it as the topic (the Mac gets the label in the UI language, as the web chip writes it).
func focusLabel(_ p: String) -> String {
    switch p {
    case "Performance": return String(localized: "Performance")
    case "Accessibility": return String(localized: "Accessibility")
    case "Tests": return String(localized: "Tests")
    case "Security": return String(localized: "Security")
    case "Usability": return String(localized: "Usability")
    case "Documentation": return String(localized: "Documentation")
    default: return p
    }
}
/// Feature ideas: the longest focus topic in UTF-16 units, as the browser field and the Mac count it.
let focusMax = 80
/// The focus topic cut to `focusMax` UTF-16 units without splitting a character.
func clampFocus(_ v: String) -> String {
    var out = ""
    for ch in v { if out.utf16.count + ch.utf16.count > focusMax { break }; out.append(ch) }
    return out
}
/// Later list → Copy as checklist: one `- [ ] Title — Summary` line per idea, as on the Mac.
func laterChecklist(_ ideas: [J]) -> String {
    ideas.map { "- [ ] \($0["title"] as? String ?? "") — \($0["summary"] as? String ?? "")" }.joined(separator: "\n") + "\n"
}
/// Changes → "Chats that changed this file": one row of `/plus/file-chats` (newest first, as the Mac answers).
struct FileChatRow: Equatable {
    let sessionId: String, seq: Int, count: Int
    let title: String?, request: String?, withdrawn: Bool, time: Date?
    var id: String { "\(sessionId)#\(seq)" }
}
func fileChatRows(_ d: J) -> [FileChatRow] {
    (d["chats"] as? [J] ?? []).compactMap { r in
        guard let sid = r["sessionId"] as? String, let seq = r["seq"] as? Int else { return nil }
        let ms = (r["time"] as? NSNumber)?.doubleValue ?? 0
        return FileChatRow(sessionId: sid, seq: seq, count: r["count"] as? Int ?? 1, title: r["title"] as? String, request: r["request"] as? String,
                           withdrawn: r["withdrawn"] as? Bool == true, time: ms > 0 ? Date(timeIntervalSince1970: ms / 1000) : nil)
    }
}
/// Later list → Open GitHub issue: the link that the Mac saved on an idea, only an https `…/<owner>/<repo>/issues/<n>` URL
/// (the same rule as the Mac's client), else nil (the button shows).
func issueLink(_ v: Any?) -> (url: URL, number: Int)? {
    guard let o = v as? J, let s = o["url"] as? String,
          s.range(of: #"^https://[A-Za-z0-9_.-]+(:[0-9]{1,5})?/[^\s/]+/[^\s/]+/issues/[0-9]{1,9}$"#, options: .regularExpression) != nil,
          let url = URL(string: s), let n = Int(s.split(separator: "/").last ?? "") else { return nil }
    return (url, n)
}

/// Changes → Tree: one branch of the branch map from `/plus/graph` (the Mac sends the current branch or a detached HEAD
/// first, then the other local branches, then remote ones, newest commit first) with its last commit and its place on the
/// map: `state` "main", "merged" (`target` took it; `merge` is the merge commit, none for a fast-forward) or "waiting"
/// (`target` is the branch that it started from, can be absent); `reached`: the main branch has its work; `level`: its
/// row (0 = the main branch). A Mac from before the map sends no `state` ("").
struct GraphBranch: Identifiable, Hashable {
    var id: String { ref }
    let ref: String, name: String, kind: String, current: Bool, sha: String, time: Int, author: String, subject: String
    let state: String, reached: Bool, target: String?, merge: String?, level: Int
    init?(_ j: J) {
        guard let ref = j["ref"] as? String, let name = j["name"] as? String, let kind = j["kind"] as? String, let sha = j["sha"] as? String else { return nil }
        self.ref = ref; self.name = name; self.kind = kind; current = j["current"] as? Bool == true; self.sha = sha
        time = j["time"] as? Int ?? 0; author = j["author"] as? String ?? ""; subject = j["subject"] as? String ?? ""
        state = j["state"] as? String ?? ""; reached = j["reached"] as? Bool == true
        target = j["target"] as? String; merge = j["merge"] as? String; level = max(0, j["level"] as? Int ?? 0)
    }
}
/// Changes → Tree: the map's order on the phone: the main branch, then each branch under its target (depth first, in the
/// Mac's order). A branch whose target is absent or not in the list starts its own tree after the main branch's tree.
func mapOrder(_ list: [GraphBranch]) -> [GraphBranch] {
    let refs = Set(list.map(\.ref))
    var under: [String: [GraphBranch]] = [:], roots: [GraphBranch] = []
    for b in list {
        if b.state != "main", let t = b.target, t != b.ref, refs.contains(t) { under[t, default: []].append(b) } else { roots.append(b) }
    }
    var out: [GraphBranch] = [], seen = Set<String>()
    func add(_ b: GraphBranch) { guard seen.insert(b.ref).inserted else { return }; out.append(b); under[b.ref]?.forEach(add) }
    (roots.filter { $0.state == "main" } + roots.filter { $0.state != "main" }).forEach(add)
    list.forEach(add) // a loop of targets (the Mac never sends one): its branches come last
    return out
}
/// One box of the map on screen; `picked: false` = dimmed (only on the way to the main branch).
struct MapRow: Identifiable { let branch: GraphBranch, picked: Bool; var id: String { branch.ref } }
/// Changes → Tree, the count cards: "merged" or "waiting" keeps the branches in that state and, not `picked` (the map dims
/// them), the branches that their arrows go through to the main branch, as on the Mac; "all" keeps all. In map order.
func mapFilter(_ list: [GraphBranch], _ filter: String) -> [MapRow] {
    let byRef = Dictionary(list.map { ($0.ref, $0) }, uniquingKeysWith: { a, _ in a })
    let picked = Set(list.filter { filter == "all" || $0.state == filter }.map(\.ref))
    var shown = Set<String>()
    for ref in picked {
        var b = byRef[ref], k = 0
        while let x = b, k <= list.count { shown.insert(x.ref); b = x.target.flatMap { byRef[$0] }; k += 1 }
    }
    return mapOrder(list.filter { shown.contains($0.ref) }).map { MapRow(branch: $0, picked: picked.contains($0.ref)) }
}
/// One commit of a branch from `/plus/graph?ref=` (newest first) and its ref tags.
struct GraphRef: Equatable { let name: String, kind: String; var current = false; var key: String { kind + ":" + name } }
struct GraphCommit: Identifiable {
    var id: String { sha }
    let sha: String, refs: [GraphRef], author: String, time: Int, subject: String
    init(sha: String, refs: [GraphRef] = [], author: String = "", time: Int = 0, subject: String = "") {
        self.sha = sha; self.refs = refs; self.author = author; self.time = time; self.subject = subject
    }
    init?(_ j: J) {
        guard let sha = j["sha"] as? String else { return nil }
        let refs = (j["refs"] as? [J] ?? []).compactMap { r -> GraphRef? in
            guard let n = r["name"] as? String, let k = r["kind"] as? String else { return nil }
            return GraphRef(name: n, kind: k, current: r["current"] as? Bool == true)
        }
        self.init(sha: sha, refs: refs, author: j["author"] as? String ?? "",
                  time: j["time"] as? Int ?? 0, subject: j["subject"] as? String ?? "")
    }
}
/// How many commits of an open branch have a match in the main branch, from `/plus/graph?ref=…&match=1`: `equal` have the same
/// change there, `changed` a similar one. nil without a count (too many commits, an error, a Mac from before the count).
/// Information only: it must never say that the branch can go.
struct BranchMatch: Equatable {
    let main: String, total: Int, equal: Int, changed: Int
    init?(_ j: J) {
        guard let m = j["match"] as? J, let main = m["main"] as? String, let total = m["total"] as? Int,
              let equal = m["equal"] as? Int, let changed = m["changed"] as? Int else { return nil }
        self.main = main; self.total = total; self.equal = equal; self.changed = changed
    }
    /// Only for a branch that the main branch does not have, as on the Mac.
    static func asks(_ b: GraphBranch) -> Bool { !b.state.isEmpty && b.state != "main" && !b.reached }
    /// What a count belongs to, from the commits' answer: the branch's newest commit, the main branch's commit and the
    /// number of pulls to refresh. The same key asks no second time (a return from a commit), a new one does.
    static func key(_ j: J, pulls: Int) -> String {
        "\((j["commits"] as? [J])?.first?["sha"] as? String ?? ""):\(j["mainSha"] as? String ?? ""):\(pulls)"
    }
    /// The Mac's three lines: the count, the two kinds, and that it is no proof.
    func lines(bundle: Bundle = uiStrings) -> [String] {
        [String(localized: "changes.match.count", defaultValue: "Commits with a match in \(main): \(equal + changed) of \(total)", bundle: bundle),
         String(localized: "changes.match.kinds", defaultValue: "Same change (spaces ignored): \(equal) · Similar change: \(changed)", bundle: bundle),
         String(localized: "changes.match.note", defaultValue: "For information only. A match does not prove that \(main) has the work: a similar change can miss a part of it, and the same change can be reverted later. Squashed commits can show no match. Merge commits are not counted.", bundle: bundle)]
    }
}
/// The tags on a commit row of an open branch: not that branch itself; the current branch first, then local branches,
/// a detached HEAD, remote branches and tags (the same order as on the Mac).
func commitTags(_ c: GraphCommit, of b: GraphBranch) -> [GraphRef] {
    let order = ["local": 0, "head": 1, "remote": 2, "tag": 3]
    let rank = { (r: GraphRef) in r.current ? -1 : order[r.kind] ?? 9 }
    return c.refs.filter { !($0.name == b.name && $0.kind == b.kind) }.enumerated()
        .sorted { rank($0.element) != rank($1.element) ? rank($0.element) < rank($1.element) : $0.offset < $1.offset }.map(\.element)
}

/// Codex-style turn timer: "7s", "1m 05s", "1h 02m".
func elapsedText(_ s: Int) -> String {
    let s = max(0, s)
    if s < 60 { return "\(s)s" }
    if s < 3600 { return String(format: "%dm %02ds", s / 60, s % 60) }
    return String(format: "%dh %02dm", s / 3600, s % 3600 / 60)
}

/// DSH TodoItem: status is pending | in_progress | completed.
struct Todo: Equatable { let content: String, status: String }
func parseTodos(_ v: Any?) -> [Todo]? {
    (v as? [J])?.compactMap { t in (t["content"] as? String).map { Todo(content: $0, status: t["status"] as? String ?? "pending") } }
}

/// DSH userQuestions projection: {active:[{callId, questions, state}]}, possibly wrapped in {val:…}. Every active row is still answerable,
/// so a phone that connects after the question was asked can still answer it (waterfall events only reach clients online at the time).
func parseQuestions(_ v: Any?, session: String) -> [Prompt] {
    let j = v as? J, a = ((j?["val"] as? J) ?? j)?["active"] as? [J] ?? []
    return a.compactMap { r in (r["callId"] as? String).map { Prompt(id: $0, event: "userQuestions/answer", agentId: session, request: r) } }
}

/// Project status: the marker of a project row, as Composer Plus draws it in the desktop sidebar. Waiting for you wins,
/// then a finished chat that you did not open (also while another chat runs), then running.
enum ProjectMark: Equatable { case waiting, done, running(Int) }
/// `busy`: `runningIds` of the whole list.
func projectMark(_ chats: [Sess], busy: Set<String>, waiting: Set<String>, finished: Set<String>) -> ProjectMark? {
    let mine = chats.filter { $0.parent == nil }
    if mine.contains(where: { waiting.contains($0.id) }) { return .waiting }
    if mine.contains(where: { finished.contains($0.id) }) { return .done }
    let n = mine.filter { busy.contains($0.id) }.count
    return n > 0 ? .running(n) : nil
}
/// Assistant apart from chats: the assistant chat's state for the badge of the Assistant tab (the same rule as a project row).
func assistantMark(_ id: String?, sessions: [Sess], busy: Set<String>, waiting: Set<String>, finished: Set<String>) -> ProjectMark? {
    guard let id, let s = sessions.first(where: { $0.id == id }) else { return nil }
    return projectMark([s], busy: busy, waiting: waiting, finished: finished)
}
/// Assistant messages only: the assistant chat shows your messages, its replies and errors (no thinking, tool or turn rows).
/// A reply that is only `[quiet]` (the assistant's "nothing to say", `quietTurn`) shows nothing, as on the Mac (client.js
/// quietStep). In an ended turn, a text sent with a tool call that asks you nothing shows only when it is the turn's last
/// text, as on the Mac (client.js replyCardsOf). In an ended turn whose last text is only `[quiet]` (the Mac's
/// hushedTurns), such a text shows only after the turn's first Auto review denial (the denial line) or when it is a result
/// line (`resultText`; client.js hushedShown): "I gave it to a subagent" goes (one table: test/fixtures/quiet-replies.json
/// `hushed`, 2026-11-27). In the running turn (after the last `.turn` line) such a text waits for the turn's end, as the
/// Mac's reply cards (review 5: its closing answer is not known yet; client.js replyCardsOf skips it until dsh's turn tail
/// comes). The Mac's chat rows show it until the turn ends (Furkan, 2026-11-27; tether/FEATURES.md, "Assistant chat: gaps").
func botLines(_ t: [Line]) -> [Line] {
    var drop = Set<Int>(), start = 0
    let talks = { (i: Int, end: Int) in t[i].kind == .assistant && i + 1 < end && t[i + 1].kind == .tool && !asksYou(t[i].text) }
    for (end, l) in t.enumerated() where l.kind == .turn {
        let texts = (start..<end).filter { t[$0].kind == .assistant && !t[$0].text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        // The Mac's replyCardsOf: only the closing answer (the turn's last text) of such texts is a card; in a turn that ends
        // with only `[quiet]`, also one after a denial or a result line (review 1, 2026-11-27: "**X.**" next to a tool call,
        // then "**X.** …" as the closing answer gave two cards with the same text on the phone).
        if let last = texts.last {
            let hushed = quietReply(t[last].text)
            var denied = false
            for i in start..<end {
                if t[i].kind == .tool, autoDenied(t[i].output) { denied = true }
                else if i != last, talks(i, end), !(hushed && (denied || resultText(t[i].text))) { drop.insert(i) }
            }
        }
        start = end + 1
    }
    for i in start..<t.count where talks(i, t.count) { drop.insert(i) }
    return t.enumerated().filter { !drop.contains($0.offset) && ($0.element.kind == .user || $0.element.kind == .error || ($0.element.kind == .assistant && !quietReply($0.element.text))) }.map(\.element)
}
/// A result line (2026-11-27): a text whose first line starts bold, the first line of the reply form (client.js resultText).
func resultText(_ text: String) -> Bool { text.range(of: #"^\s*(\*\*|__)(?=\S)(.+?)(?<=\S)\1"#, options: .regularExpression) != nil }
/// A tool result that Auto review denied: dsh's own text or the auto-review-agent-first plugin's (client.js and index.js AUTO_DENIED).
func autoDenied(_ output: String?) -> Bool {
    guard let o = output else { return false }
    return o.hasPrefix("Error: Auto review denied this tool call") || o.hasPrefix("Error: Auto review rejected tool \"")
}
/// A reply text that asks you for something (client.js asksYou): an `onay` block, an option list or a For you line.
func asksYou(_ text: String) -> Bool { let h = replyHead(text); return !onayBlocks(text).isEmpty || !h.options.isEmpty || h.asks }
/// Order by status (view only): finished and not opened, then running or waiting, then the rest; else dsh's order.
func statusRank(_ s: Sess, busy: Set<String>, waiting: Set<String>, finished: Set<String>) -> Int {
    finished.contains(s.id) ? 0 : busy.contains(s.id) || waiting.contains(s.id) ? 1 : 2
}
/// Recent projects filter: a chat counts when it changed in the last 2 hours, runs, waits, finished unseen, or is open.
func recentChat(_ s: Sess, busy: Set<String>, now: Date, open: String?, waiting: Set<String>, finished: Set<String>) -> Bool {
    s.id == open || waiting.contains(s.id) || finished.contains(s.id) || busy.contains(s.id) || (s.updated.map { now.timeIntervalSince($0) <= 7200 } ?? false)
}

/// Green dots from the Mac (Composer Plus keeps them): the chats that finished and that no device opened yet. Only root
/// chats that are idle now and not archived (DSH hides an archived chat's dot), and never the chat on screen (it is read
/// while you look at it).
func shownUnread(host: [String], sessions: [Sess], archived: Set<String> = [], open: String?) -> Set<String> {
    let busy = runningIds(sessions)
    let idle = Set(sessions.filter { $0.parent == nil && !busy.contains($0.id) && !archived.contains($0.id) }.map(\.id))
    return Set(host).intersection(idle).subtracting(open.map { [$0] } ?? [])
}
/// The green dots after a list load. The Mac's list is the only source, so the count is the Mac's count. `route`: the
/// Mac's gateway has the `unread` route (nil: not known yet, before `/me`). A Mac without it cannot tell which chats were
/// read on the Mac, so no dot shows (a guess would keep dots of chats read there). `host`: the Mac's list, or nil when it
/// could not answer: then the last list (`kept`) stays.
func listDots(host: [String]?, route: Bool?, kept: Set<String>, sessions: [Sess], archived: Set<String>, open: String?) -> Set<String> {
    if route == false { return [] }
    return shownUnread(host: host ?? Array(kept), sessions: sessions, archived: archived, open: open)
}

/// A chat shows "Running" while its own turn or one of its subagents runs, as in the DSH desktop sidebar.
func isRunning(_ s: Sess, _ all: [Sess]) -> Bool { s.running || all.contains { $0.parent == s.id && $0.running } }
/// `isRunning` for every chat of a list at once: the chats that run and the parents of running subagents. A list
/// reads this set once, not the whole list again for each row.
func runningIds(_ all: [Sess]) -> Set<String> { Set(all.filter(\.running).flatMap { [$0.id] + ($0.parent.map { [$0] } ?? []) }) }

/// Branch per chat: the branch of the chat's folder (`GET /plus/worktrees`); nil outside a git repository.
struct BranchState: Equatable {
    let name: String, upstream: String?, ahead: Int, behind: Int, changes: Int
    init?(_ o: J) {
        guard o["repo"] as? Bool == true, let b = o["branch"] as? String, !b.isEmpty else { return nil }
        name = b; upstream = o["upstream"] as? String
        ahead = o["ahead"] as? Int ?? 0; behind = o["behind"] as? Int ?? 0; changes = o["changes"] as? Int ?? 0
    }
    /// "3 changes · ↑2 ↓1", or "not pushed" without an upstream; zero parts are left out. A detached HEAD (`(abc1234)`)
    /// is not a branch to push, as on the Mac.
    var detail: String {
        var parts: [String] = []
        if changes > 0 { parts.append(changes == 1 ? String(localized: "1 change") : String(localized: "\(changes) changes")) }
        if upstream == nil { if !name.hasPrefix("(") { parts.append(String(localized: "not pushed")) } }
        else if ahead > 0 || behind > 0 { parts.append([ahead > 0 ? "↑\(ahead)" : nil, behind > 0 ? "↓\(behind)" : nil].compactMap { $0 }.joined(separator: " ")) }
        return parts.joined(separator: " · ")
    }
}

struct Sess: Identifiable {
    let id: String, title: String, cwd: String, parent: String?, running: Bool, preset: String?, model: String?, context: Double?, permission: String?, todos: [Todo]?, updated: Date?, questions: [Prompt], goal: Goal?
    /// dsh's `plan` projection ({active, pending?}); nil when dsh does not send it.
    var plan: J? = nil
    /// dsh's "New session" chat with no message yet (dsh's `blank`).
    var blank = false
    init?(_ j: J) {
        guard let id = j["sessionId"] as? String else { return nil }
        let p = (j["projections"] as? J)?["values"] as? J
        self.id = id; title = (p?["title"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? String(localized: "Untitled")
        // Only a subagent chat has a parent here. dsh's fork (Branch, Composer Plus Redo, Tether's Fork) also writes
        // parentSessionId but no origin: that chat is a root chat of its own (as in dsh's sidebar and index.js isRootChat).
        cwd = j["cwd"] as? String ?? ""
        parent = ((j["origin"] as? String) == "subagent" ? j["parentSessionId"] as? String : nil) ?? (p?["subagent"] as? J)?["parentSessionId"] as? String
        running = j["running"] as? Bool ?? false; preset = p?["agentPreset"] as? String
        updated = (j["updatedAt"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
        permission = (p?["permissions"] as? J)?["currentValue"] as? String
        todos = parseTodos(p?["todos"])
        questions = parseQuestions(p?["userQuestions"], session: id)
        // Projection nests the goal: {val?:{goal:{id,revision,phase,...}, roundsStarted}}; flatten for Goal.
        let gv = (p?["goal"] as? J).map { ($0["val"] as? J) ?? $0 }
        goal = Goal((gv?["goal"] as? J)?.merging(gv ?? [:]) { a, _ in a })
        let ms = p?["modelSelection"] as? J
        model = modelLabel((ms?["next"] as? J) ?? (ms?["lastUsed"] as? J))
        let cp = p?["contextPressure"] as? J, used = (cp?["projectedTokens"] as? NSNumber)?.doubleValue, win = (cp?["contextWindow"] as? NSNumber)?.doubleValue
        context = used.flatMap { u in win.flatMap { $0 > 0 ? u / $0 : nil } }
        plan = p?["plan"] as? J
        blank = j["blank"] as? Bool ?? false
    }
}

struct Workspace: Identifiable {
    let id: String, path: String, title: String, sessions: [String]
    init?(_ j: J?) {
        guard let j, let id = j["workspaceId"] as? String else { return nil }
        self.id = id; path = j["path"] as? String ?? ""; sessions = j["sessionIds"] as? [String] ?? []
        title = (j["title"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? (path as NSString).lastPathComponent
    }
}

struct Cmd: Identifiable { var id: String { name }; let name: String, desc: String, hint: String? }

struct Prompt: Identifiable { let id: String; let event: String; let agentId: String?; let request: J }

struct Question: Identifiable {
    struct Opt: Identifiable { var id: String { label }; let label: String; let desc: String? }
    let id: String, question: String, detail: String?, header: String?, multi: Bool, options: [Opt]
    /// DSH plan-review intent: the label that approves the plan in one tap.
    var approve: String? = nil
    static func parse(_ r: J) -> [Question] {
        (r["questions"] as? [J] ?? []).compactMap { q in
            guard let id = q["id"] as? String else { return nil }
            let intent = q["intent"] as? J
            return Question(id: id, question: q["question"] as? String ?? "", detail: q["detail"] as? String, header: q["header"] as? String,
                            multi: q["multiSelect"] as? Bool ?? false,
                            options: (q["options"] as? [J] ?? []).compactMap { o in (o["label"] as? String).map { Opt(label: $0, desc: o["description"] as? String) } },
                            approve: intent?["kind"] as? String == "plan-review" ? intent?["approve"] as? String : nil)
        }
    }
}

struct ModelGroup: Identifiable { let id: String, name: String; let models: [Model] }
struct Model: Identifiable { let id: String, name: String; let efforts: [String] }
struct Preset: Identifiable { let id: String, name: String; let broken: Bool; var isDefault = false }
/// DSH presets often ship only an id ("ptc", "standard"); show "PTC" / "Standard" instead of raw ids.
func presetLabel(_ id: String) -> String { id.count <= 3 ? id.uppercased() : id.prefix(1).uppercased() + id.dropFirst() }
// The catalog sends raw ids as names; DSH desktop labels them itself, so mirror its labels.
func permLabel(_ id: String, _ name: String?) -> String {
    let known = ["read-only": String(localized: "Read only"), "workspace-write": String(localized: "Workspace write"), "danger-full-access": String(localized: "Full access"), "auto": String(localized: "Auto review (experimental)")]
    if let n = name, n != id, !n.isEmpty { return n }
    return known[id] ?? id
}
/// The session's preset only when it isn't the default one; the composer chip shows nothing otherwise.
func customPreset(_ cur: String?, _ presets: [Preset]) -> Preset? {
    guard let cur, presets.first(where: { $0.isDefault })?.id != cur else { return nil }
    return presets.first { $0.id == cur }
}
struct Hit: Identifiable { let id = UUID(); let session: String, snippet: String }
struct Found: Identifiable { var id: String { fp }; let fp: String, name: String, host: String; let port: Int }

struct Goal {
    let ref: J, objective: String, phase: String, rounds: Int, max: Int, blocked: String?
    init?(_ v: Any?) {
        guard let j = v as? J, let id = j["id"] as? String, let rev = j["revision"] else { return nil }
        ref = ["id": id, "revision": rev]; objective = j["objective"] as? String ?? ""; phase = j["phase"] as? String ?? ""
        rounds = j["roundsStarted"] as? Int ?? 0; max = j["maxGoalRounds"] as? Int ?? 0
        blocked = (j["blockedReason"] as? J)?["message"] as? String
    }
    var paused: Bool { phase == "paused" }
    /// "paused · 2/10" for the conversation's goal card.
    var summary: String { [phase, max > 0 ? "\(rounds)/\(max)" : rounds > 0 ? "\(rounds)" : ""].filter { !$0.isEmpty }.joined(separator: " · ") }
}

// MARK: - Keychain: one item holding every pairing (tokens included), this device only.

enum Keychain {
    static func item(_ account: String) -> J { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "dsh-mobile", kSecAttrAccount as String: account] }
    private static func read(_ account: String) -> Data? {
        var q = item(account); q[kSecReturnData as String] = true
        var out: AnyObject?
        return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
    /// Every paired Mac. The one-Mac build stored a single pairing under "pairing": it moves into the list once, and
    /// `legacy` returns its fingerprint so that Mac keeps its old UserDefaults keys.
    static func load() -> (list: [Pairing], legacy: String?) {
        if let d = read("pairings"), let list = try? JSONDecoder().decode([Pairing].self, from: d) {
            return (list, UserDefaults.standard.string(forKey: "legacyMac"))
        }
        guard let d = read("pairing"), let one = try? JSONDecoder().decode(Pairing.self, from: d) else { return ([], nil) }
        save([one]); UserDefaults.standard.set(one.fp, forKey: "legacyMac")
        // Delete the old item only when the list is really saved; otherwise the next launch tries again.
        if read("pairings") != nil { SecItemDelete(item("pairing") as CFDictionary) }
        return ([one], one.fp)
    }
    static func save(_ list: [Pairing]) {
        SecItemDelete(item("pairings") as CFDictionary)
        guard !list.isEmpty, let d = try? JSONEncoder().encode(list) else { return }
        var a = item("pairings"); a[kSecValueData as String] = d; a[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(a as CFDictionary, nil)
    }
}

/// Accepts the server only if its leaf certificate matches the pinned fingerprint; system CAs are never consulted.
final class Pinner: NSObject, URLSessionTaskDelegate {
    let fp: String
    /// Pairing only: called once the Mac's certificate matched (the Mac is reachable and has the request).
    var onTrusted: (() -> Void)?
    /// True after a certificate that did not match; URLSession then reports only "cancelled".
    private(set) var rejected = false
    init(fp: String) { self.fp = fp }
    func urlSession(_ s: URLSession, didReceive ch: URLAuthenticationChallenge) async -> (URLSession.AuthChallengeDisposition, URLCredential?) {
        // Non-trust challenges (e.g. client-certificate probes) must not kill the handshake; default handling sends no cert and never bypasses the pin below.
        guard ch.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust else { return (.performDefaultHandling, nil) }
        guard let t = ch.protectionSpace.serverTrust,
              let leaf = (SecTrustCopyCertificateChain(t) as? [SecCertificate])?.first,
              pinMatches(der: SecCertificateCopyData(leaf) as Data, fp: fp) else { rejected = true; return (.cancelAuthenticationChallenge, nil) }
        onTrusted?()
        return (.useCredential, URLCredential(trust: t))
    }
    // WebSocket tasks may deliver the trust challenge at task level; same pin, same rules.
    func urlSession(_ s: URLSession, task: URLSessionTask, didReceive ch: URLAuthenticationChallenge) async -> (URLSession.AuthChallengeDisposition, URLCredential?) {
        await urlSession(s, didReceive: ch)
    }
}

// MARK: - Client

/// The open chat's streaming reply and thinking (`Client.live`).
@MainActor final class LiveText: ObservableObject {
    @Published var streaming = ""
    @Published var reasoning = ""
    func clear() { if !streaming.isEmpty { streaming = "" }; if !reasoning.isEmpty { reasoning = "" } }
}

/// Runs `work` for each `run()`, but never twice at the same time: a `run()` while it works runs it once more after
/// it ends (many calls then make one). A burst of list events loads the list at most twice.
@MainActor final class Coalesced {
    private let work: () async -> Void
    private var running = false, again = false
    init(_ work: @escaping () async -> Void) { self.work = work }
    func run() {
        guard !running else { again = true; return }
        running = true
        Task { @MainActor in
            repeat { again = false; await work() } while again
            running = false
        }
    }
}

@MainActor final class Client: ObservableObject {
    enum Conn: String { case off = "Not connected", connecting = "Connecting…", connected = "Connected", reconnecting = "Reconnecting…" }

    /// Every paired Mac, in the picker's order; no limit. Saved in the Keychain as one item.
    @Published var pairings: [Pairing] { didSet { Keychain.save(pairings) } }
    /// The Mac on screen. Every request, socket and list uses only this Mac's address, pin and token.
    @Published var activeFp: String? { didSet { UserDefaults.standard.set(activeFp, forKey: "activeMac"); if activeFp != oldValue { plusKnown = false } } }
    /// The Mac paired by the one-Mac build: it keeps the old bare UserDefaults keys (see macKey).
    private let legacyFp: String?
    /// The active Mac's pairing. Writes go into `pairings` (address learned from Bonjour, Tailscale, renewed token).
    var pairing: Pairing? {
        get { pairings.first { $0.fp == activeFp } }
        set {
            if let n = newValue { pairings = upserted(pairings, n); activeFp = n.fp }
            else if let fp = activeFp { pairings.removeAll { $0.fp == fp }; activeFp = nil }
        }
    }
    private func key(_ k: String) -> String { macKey(k, activeFp, legacy: legacyFp) }
    /// The Mac in the "Rename Mac" box (Mac picker or Settings), and the text in that box. The text is set only when
    /// the box opens: Save reads it after the box starts to close.
    @Published var renamingMac: Pairing? { didSet { if let p = renamingMac { renameText = p.title } } }
    @Published var renameText = ""
    /// The name the pair screen shows for a code: the user's own name for that Mac, else the Mac's name, else its address.
    func shownName(_ inv: Invite) -> String { knownAlias(pairings, inv) ?? inv.mac ?? inv.host }

    init() {
        let (list, legacy) = Keychain.load()
        pairings = list; legacyFp = legacy
        let saved = UserDefaults.standard.string(forKey: "activeMac")
        activeFp = list.contains { $0.fp == saved } ? saved : list.first?.fp
        route = Client.savedRoute(UserDefaults.standard.string(forKey: macKey("route", activeFp, legacy: legacy)))
        finished = Set(UserDefaults.standard.stringArray(forKey: macKey("finished", activeFp, legacy: legacy)) ?? [])
        replyMarks = Client.loadReplyMarks(macKey("replyRead", activeFp, legacy: legacy))
        Client.splitNotify(.standard, macs: list.map(\.fp), legacy: legacy)
        loadNotify()
        // A paired Mac connects as soon as the app is active: the first frames show the spinner, not "Not connected".
        if activeFp != nil { state = .connecting }
    }

    @Published var state = Conn.off
    @Published var upstream = ""
    @Published var error: String?
    /// The one pairing that runs now (pair screen). Only one at a time: `pair` refuses a second while this is busy.
    @Published var pairPhase = PairPhase.idle
    /// A tether://pair link that another app (the Camera) opened: the pair screen asks before it connects.
    @Published var linkInvite: Invite?
    private var pairTask: Task<Bool, Never>?
    /// The "Add a Mac" pair sheet is open (from the Mac picker or Settings).
    @Published var addingMac = false
    @Published var path: [String] = [] // Sessions navigation stack; non-empty = conversation on screen
    /// The tab bar, in its order. The Assistant has the slot of the old Agents tab.
    enum Tab: CaseIterable { case sessions, assistant, settings }
    /// Tether opens on the Assistant (at each start and after each pairing). The tab is not saved, so no saved value can
    /// open a removed screen.
    @Published var tab = Tab.assistant
    @Published var sessions: [Sess] = []
    @Published var sessionsLoaded = false // a session/list reply arrived for this pairing
    /// Sessions whose turn ended while you were elsewhere; cleared when opened (desktop's unread dot).
    @Published var finished = Set<String>() {
        // no Mac on screen (last one unpaired): nothing to save, and the bare key may still belong to the migrated Mac
        didSet { if activeFp != nil { UserDefaults.standard.set(Array(finished), forKey: key("finished")) } }
    }
    /// Damon reply cards: this phone's read marks per chat (`markReplies`), kept per Mac. The Mac keeps its own marks in
    /// its browser, so a card that you read on one device stays New on the other.
    @Published var replyMarks: [String: ReplyMark] = [:] {
        didSet { if activeFp != nil { UserDefaults.standard.set(try? JSONEncoder().encode(replyMarks), forKey: key("replyRead")) } }
    }
    private static func loadReplyMarks(_ key: String) -> [String: ReplyMark] {
        UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode([String: ReplyMark].self, from: $0) } ?? [:]
    }
    /// The newest event seq of the open chat (its first snapshot, then each live event).
    var lastSeq: Int? { events.last?["seq"] as? Int }
    /// The first view of chat `sid`: every reply up to seq `top` counts as read (client.js createReplyRead `start`).
    func startReplyMarks(_ sid: String, top: Int) { if replyMarks[sid] == nil { replyMarks[sid] = ReplyMark(floor: top, read: []) } }
    /// `ids` read in chat `sid` (a tap on a card or one of its buttons); `cards`: the chat's cards, for the floor.
    func readReplies(_ sid: String, _ ids: [String], cards: [ReplyCardID]) {
        guard let m = replyMarks[sid] else { return }
        var n = markReplies(m, ids, cards); n.read = Array(n.read.suffix(200))
        if n != m { replyMarks[sid] = n }
    }
    /// Mark all as read: every card up to seq `top`.
    func readAllReplies(_ sid: String, top: Int) { replyMarks[sid] = ReplyMark(floor: max(top, replyMarks[sid]?.floor ?? -1), read: []) }
    @Published var current: String?
    /// Branch badge (Composer Plus): the git branch of each chat's folder at its last turn, as the Mac recorded it.
    @Published var branches: [String: String] = [:]
    @Published var transcript: [Line] = [] { didSet { transcriptVersion &+= 1 } }
    /// Counts every change of `transcript` (also an output set in place): the key of `DamonLinesCache`.
    private(set) var transcriptVersion = 0
    /// The reply and the thinking while they stream. Not on Client: a token then redraws only the views that show the
    /// text, not every view of the app (Sessions too, as the stream stays open after Back).
    let live = LiveText()
    /// The reply's text streams now (`live.streaming` is not empty). It changes twice per reply, not per token: the chat
    /// reads it to stop the step group's spinner while the answer is written.
    @Published private(set) var answering = false
    private func clearLive() { live.clear(); if answering { answering = false } }
    @Published var running = false
    /// DSH's own turn/start time (event `time`, ms), so the turn timer is right even when the chat is opened mid-turn.
    @Published var turnStartedAt: Date?
    /// What prompt() is doing right now ("Uploading x…" / "Sending…"), shown under the optimistic bubble.
    @Published var sendStatus: String?
    @Published var usage: J?
    /// Context-window size from the newest `request/context` record; nil until one is seen in this session's log.
    @Published var contextWindow: Double?
    @Published var model: String?
    @Published var defaultModel: String?
    @Published var catalog: [ModelGroup] = []
    @Published var workspaces: [Workspace] = []
    @Published var pinned: [String] = []
    @Published var archived: [String] = []
    @Published var commands: [Cmd] = []
    @Published var presets: [Preset] = []
    @Published var perms: [Preset] = [] // permissionPresets/catalog options (id = value)
    @Published var liveTodos: [Todo]? // latest todo/write in the follow stream; nil = not seen yet
    var shownTodos: [Todo] { liveTodos ?? currentSess?.todos ?? [] }
    @Published var goal: Goal?
    /// The follow snapshot is a window; true when DSH has earlier history to page in via session/page.
    @Published var hasOlder = false
    private var oldestSeq: Int?, throughSeq: Int?, replaying = false
    /// Every event of the open chat, oldest first: rollback markers can hide earlier rows, so the rows are rebuilt from it.
    private var events: [J] = [] { didSet { approvalRead = nil } }
    /// The approvals of `events` for one fork offset: a text that streams draws the chat often, and the log did not change.
    private var approvalRead: (from: Int, offer: ApprovalOffer?)?
    /// One-click Continue: the turn seq to resume after, when the last turn stopped, failed or was cut off.
    @Published var continueSeq: Int?
    /// Next message prediction (Composer Plus, switched on in the Mac's Settings): the guess for the chat's last finished turn.
    @Published var prediction: (seq: Int, text: String)?
    private var predicted: String? // "sid:seq" asked already: one model call per finished turn
    /// Composer Plus routes on this Mac (`/me` → plus). An older gateway or plugin has none: those features hide.
    @Published var plus: Set<String> = []
    /// The Mac's Task board switch, read with each connection (`GET /plus/board`): the chat menu hides the board when
    /// it is off there. nil: not known (an older gateway) - the row shows.
    @Published private(set) var boardOn: Bool?
    /// `plus` is the answer of the Mac on screen (its `/me` came): only then does a missing route mean "no route".
    @Published private(set) var plusKnown = false
    /// Turn rollback: dsh-rewind-plugin owns rollback, or the switch is off on the Mac (then no ↶).
    @Published var rollbackOn = false
    /// Allow for this chat: chat id → tools allowed without asking.
    @Published var grants: [String: [String]] = [:]
    /// Pending prompts (DSH inbox): "next-turn" waits for the running turn, "next-step" is steering.
    @Published var inbox: [String: [J]] = [:]
    var queued: [J] { (inbox["next-step"] ?? []) + (inbox["next-turn"] ?? []) }
    @Published var prompts: [Prompt] = []
    @Published var found: [String: Found] = [:]
    enum Route { case lan, tailscale }
    /// The route that answered last for a Mac, kept across launches (a stale one costs one 5 s fallback, then the next
    /// answer saves the right one). A probe runs only when nothing is saved.
    nonisolated static func savedRoute(_ raw: String?) -> Route? { raw == "tailscale" ? .tailscale : raw == "lan" ? .lan : nil }
    nonisolated static func routeValue(_ r: Route?) -> String? { r.map { $0 == .tailscale ? "tailscale" : "lan" } }
    @Published var route: Route?
    @Published var onWiFi = true
    /// Why the last attempt failed, per address; shown in Settings so a dead route is visible instead of guessed.
    @Published var lastFail: String?
    /// Off Wi‑Fi with the Mac unreachable: run the Tailscale Shortcut once per outage (re-armed when connected or on Wi‑Fi).
    // off by default: it brings the Shortcuts app to the front; a Shortcuts automation or VPN On Demand does it silently
    // new key: the previous build stored "tsAuto" defaulting to on
    @Published var tsAuto = UserDefaults.standard.bool(forKey: "tsAutoShortcut") { didSet { UserDefaults.standard.set(tsAuto, forKey: "tsAutoShortcut") } }
    /// The Shortcut came back with x-success at least once, so it is installed and allowed to run unattended.
    /// iOS gives apps no list of the user's shortcuts: one run from Tether is the only way to know that it is there.
    @Published var tsReady = UserDefaults.standard.bool(forKey: "tsReady") { didSet { UserDefaults.standard.set(tsReady, forKey: "tsReady") } }
    /// Why the last run from Tether failed, as Shortcuts reports it (errorMessage); nil after a good run.
    @Published var tsError: String?
    private var tsTried = false

    /// Settings › Notifications (kept on this iPhone, one set for each paired Mac): turn finished, approval, question and
    /// error notifications of the Mac on screen. Off by default for each Mac. Tether asks iOS for the permission only when
    /// the user switches it on.
    static let notifyKey = "notifications"
    /// Settings › Notifications › Only between these hours. Off by default: every hour.
    /// From and To are minutes after midnight. To before From goes past midnight; From equal to To is all day.
    static let hoursKey = "notifyHours", fromKey = "notifyFrom", toKey = "notifyTo"
    /// Settings › Notifications › Notifications only from Damon (2026-11-24). On by default: a Mac with a Damon chat sends
    /// only the alerts of Damon's chat (and its subagents); Damon reports the other chats, so one event is one alert.
    static let damonOnlyKey = "notifyDamonOnly"
    /// Settings › Notifications › Reminders (2026-12-15). On by default: a reminder that you asked Damon for (the Mac's
    /// reminderRun) comes with the title Reminder, its own sound (Resources/reminder.caf) and its own group. Off: the
    /// usual Turn finished alert.
    static let remindersKey = "notifyReminders"
    /// The settings that each Mac has (see macKey). Older builds kept one set for every Mac under the first four bare keys.
    static let notifyKeys = [notifyKey, hoursKey, fromKey, toKey, damonOnlyKey, remindersKey]
    /// Every UserDefaults key that belongs to one Mac: unpairing (and a new certificate for the same Mac) removes them.
    /// `seenSessions` is no longer written (older builds guessed dots from it); it stays here so that unpairing removes it.
    static let perMacKeys = ["seenSessions", "finished", "drafts", "replyRead", "route"] + notifyKeys
    /// The values of the Mac on screen; `loadNotify` reads them when the Mac changes.
    @Published private(set) var notifyOn = false
    /// The iOS permission ask runs: the switch waits, so a second tap cannot start a second ask.
    @Published private(set) var notifyAsking = false
    /// iOS refused the permission (now or before): the switch stays off and Settings says where to allow it.
    @Published private(set) var notifyDenied = false
    /// The iOS permission ask. iOS shows its alert only the first time; after that it gives the saved answer. Tests replace it.
    var askNotify: () async -> Bool = { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false }

    /// The Settings switch of the Mac on screen. Switching it on asks iOS first; a refusal keeps it off. The user can switch
    /// Macs while iOS asks: the answer goes to the Mac that asked, and shows only while that Mac is on screen.
    @discardableResult func setNotify(_ on: Bool) async -> Bool {
        guard on != notifyOn, !notifyAsking, let mac = activeFp else { return on == notifyOn }
        if on {
            notifyAsking = true
            defer { notifyAsking = false }
            guard await askNotify() else { notifyDenied = true; return false }
        }
        notifyDenied = false
        UserDefaults.standard.set(on, forKey: macKey(Client.notifyKey, mac, legacy: legacyFp))
        if activeFp == mac { notifyOn = on; if on { registerPush() }; syncPush() }
        return true
    }

    @Published var notifyHours = false { didSet { saveNotify(Client.hoursKey, notifyHours) } }
    @Published var notifyFrom = 8 * 60 { didSet { saveNotify(Client.fromKey, notifyFrom) } }
    @Published var notifyTo = 22 * 60 { didSet { saveNotify(Client.toKey, notifyTo) } }
    @Published var notifyDamonOnly = true { didSet { saveNotify(Client.damonOnlyKey, notifyDamonOnly) } }
    @Published var notifyReminders = true { didSet { saveNotify(Client.remindersKey, notifyReminders) } }
    /// Notifications only from Damon lets this chat's alert through: no Damon chat on this Mac (every chat), Damon's chat,
    /// or one of its subagents (the Mac's rootOf, from the chat list).
    func damonAllows(_ sid: String?) -> Bool {
        guard notifyDamonOnly, let bot = botId else { return true }
        var at = sid, n = 0
        while let s = at, n < 32 { if s == bot { return true }; at = sessions.first { $0.id == s }?.parent; n += 1 }
        return false
    }
    private func saveNotify(_ k: String, _ v: Any) { if activeFp != nil { UserDefaults.standard.set(v, forKey: key(k)); syncPush() } }

    // MARK: Push (APNs): the notifications also while Tether is closed
    /// The Mac on screen can send Tether's notifications through APNs (`/me` → push: it has an APNs key).
    @Published private(set) var macPush = false
    /// The Mac on screen sends this iPhone its notifications through APNs now: Tether then sends no local ones (no double).
    @Published private(set) var pushOn = false
    /// This iPhone's APNs device token (hex), the same for every Mac.
    static let pushTokenKey = "apnsToken"
    private var pushTask: Task<Void, Never>?
    /// `POST /push` body: this Mac's switch and hours, the device token, and the phone's time zone for the hours.
    /// `damonOnly`: Notifications only from Damon. `reminders`: Reminders. `mac`: the name that you gave this Mac (Rename
    /// Mac), for the alert's subtitle; nil keeps the Mac's own name.
    static func pushBody(on: Bool, token: String?, sandbox: Bool, damonOnly: Bool = true, reminders: Bool = true, mac: String? = nil, hours: Bool, from: Int, to: Int, tz: String, reason: String? = nil) -> J {
        guard on, let token else { return on ? ["on": false, "reason": String((reason ?? "no device token from iOS yet").prefix(200))] : ["on": false] }
        var b: J = ["on": true, "token": token, "sandbox": sandbox, "damonOnly": damonOnly, "reminders": reminders, "hours": hours ? ["from": from, "to": to, "tz": tz] as J : NSNull()]
        if let mac { b["mac"] = mac }
        return b
    }
    /// Why iOS gave no device token (AppDelegate). Settings › Notifications shows it, and it goes to the Mac (its pairing
    /// page shows it), so a silent "only while Tether is open" does not hide the cause.
    @Published private(set) var tokenError: String?
    /// Why the Mac did not take the settings (`POST /push` failed).
    @Published private(set) var syncError: String?
    var pushError: String? { tokenError ?? syncError }
    /// Ask iOS for the device token; it comes to `pushToken(_:)` (AppDelegate). iOS gives one only with the push entitlement.
    /// Each connection asks again (Tether's own rule since 2026-11-09): iOS answers at once with the same token, and a phone
    /// whose first ask failed (no network, an install without the entitlement) gets the next chance without a new install.
    func registerPush() { if notifyOn, macPush { UIApplication.shared.registerForRemoteNotifications() } }
    func pushToken(_ hex: String) {
        tokenError = nil
        UserDefaults.standard.set(hex, forKey: Client.pushTokenKey)
        syncPush()
    }
    func pushFailed(_ why: String) { tokenError = why; syncPush() }
    /// Send the Mac on screen this Mac's notification settings (half a second after the last change: a time picker
    /// changes many times). A Mac without APNs gets nothing.
    func syncPush() {
        guard macPush, let mac = activeFp else { return }
        pushTask?.cancel()
        #if DEBUG
        let sandbox = true // a development build gets its token from APNs' sandbox
        #else
        let sandbox = false
        #endif
        let body = Client.pushBody(on: notifyOn, token: UserDefaults.standard.string(forKey: Client.pushTokenKey), sandbox: sandbox,
                                   damonOnly: notifyDamonOnly, reminders: notifyReminders, mac: pairing?.label, hours: notifyHours, from: notifyFrom, to: notifyTo, tz: TimeZone.current.identifier, reason: tokenError)
        pushTask = Task {
            try? await Task.sleep(for: .milliseconds(500))
            guard !Task.isCancelled, self.activeFp == mac else { return }
            do {
                let r = try await self.call("/push", body) as? J
                if self.activeFp == mac { self.pushOn = r?["push"] as? Bool == true; if self.syncError != nil { self.syncError = nil } }
            } catch is CancellationError {
            } catch {
                // The Mac did not take the settings: keep the last state, say why (the next connection sends them again).
                if self.activeFp == mac { self.syncError = error.localizedDescription }
            }
        }
    }
    /// Unpair: the Mac stops its pushes to this iPhone. Best effort, with that Mac's own pin and token: the pairing is gone after.
    private func unpush(_ p: Pairing) {
        let s = URLSession(configuration: .ephemeral, delegate: Pinner(fp: p.fp), delegateQueue: nil)
        for host in [p.host] + (p.ts.map { [$0] } ?? []) {
            guard let u = URL(string: "https://\(host):\(p.port)/push") else { continue }
            var r = URLRequest(url: u, timeoutInterval: 5)
            r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.setValue("Bearer \(p.token)", forHTTPHeaderField: "Authorization")
            r.httpBody = try? JSONSerialization.data(withJSONObject: ["on": false])
            s.dataTask(with: r).resume()
        }
        s.finishTasksAndInvalidate()
    }
    /// Show the notification settings of the Mac on screen. A Mac with no saved value (a new Mac), or no Mac, is off.
    private func loadNotify() {
        let d = UserDefaults.standard, mac = activeFp != nil
        notifyOn = mac && d.bool(forKey: key(Client.notifyKey))
        notifyHours = mac && d.bool(forKey: key(Client.hoursKey))
        notifyFrom = (mac ? d.object(forKey: key(Client.fromKey)) as? Int : nil) ?? 8 * 60
        notifyTo = (mac ? d.object(forKey: key(Client.toKey)) as? Int : nil) ?? 22 * 60
        notifyDamonOnly = (mac ? d.object(forKey: key(Client.damonOnlyKey)) as? Bool : nil) ?? true
        notifyReminders = (mac ? d.object(forKey: key(Client.remindersKey)) as? Bool : nil) ?? true
    }
    /// Older builds kept one notification set for every Mac under the bare keys. Once, copy it to each paired Mac (the
    /// owner's choice: nothing changes for the Macs that are paired now; a Mac paired later starts off). The bare keys
    /// stay only for the Mac that the one-Mac build migrated (macKey gives it the bare key). Copy, then remove, then set
    /// the flag: when the app stops between them, the next start does it again with the same result.
    static func splitNotify(_ d: UserDefaults, macs: [String], legacy: String?) {
        guard !d.bool(forKey: "notifyPerMac") else { return }
        for k in notifyKeys { if let v = d.object(forKey: k) { for fp in macs { d.set(v, forKey: macKey(k, fp, legacy: legacy)) } } }
        if !macs.contains(where: { $0 == legacy }) { for k in notifyKeys { d.removeObject(forKey: k) } }
        d.set(true, forKey: "notifyPerMac")
    }
    /// The four notifications (turn finished, approval, question, error) go out at `now`: switched on, and inside the hours when they are on.
    func shouldNotify(at now: Date = .now) -> Bool {
        guard notifyOn else { return false }
        guard notifyHours, notifyFrom != notifyTo else { return true }
        let t = Calendar.current.dateComponents([.hour, .minute], from: now), m = (t.hour ?? 0) * 60 + (t.minute ?? 0)
        return notifyFrom < notifyTo ? (notifyFrom..<notifyTo).contains(m) : m >= notifyFrom || m < notifyTo
    }

    /// `loadSessions` for the Mac's list events, coalesced.
    private lazy var listLoads = Coalesced { [weak self] in try? await self?.loadSessions() }
    private var urlSession: URLSession?, sessionFp = ""
    private var ws: URLSessionWebSocketTask?
    private var followId: String?
    private var attempt = 0, probing = false
    private var browser: NWBrowser?
    private var pathMon: NWPathMonitor?
    private var tunnels: Set<String> = []

    var currentSess: Sess? { sessions.first { $0.id == current } }
    /// Plain-language problem with DSH behind the gateway; nil when fine or unknown.
    var upstreamText: String? {
        switch upstream {
        case "", "connected": return nil
        case "disconnected": return String(localized: "DSH is closed or restarting on your Mac.")
        default: return String(localized: "DSH on your Mac is not responding.")
        }
    }
    /// What the next turn will use: live header/selection, else the session's saved selection, else DSH's default.
    var shownModel: String? { model ?? currentSess?.model ?? defaultModel }
    func title(_ id: String) -> String { sessions.first { $0.id == id }?.title ?? String(id.prefix(8)) }

    /// Unsent composer text per session of the active Mac, kept across navigation and app restarts (text only).
    func draft(_ sid: String?) -> String { (UserDefaults.standard.dictionary(forKey: key("drafts")) as? [String: String])?[sid ?? ""] ?? "" }
    func setDraft(_ t: String, _ sid: String?) {
        guard let sid else { return }
        var d = UserDefaults.standard.dictionary(forKey: key("drafts")) as? [String: String] ?? [:]
        d[sid] = t.isEmpty ? nil : t
        UserDefaults.standard.set(d, forKey: key("drafts"))
    }

    /// Sidebar order like desktop DSH: pinned, one section per project, unassigned, archived.
    /// `project` (a workspace id) narrows every group to that project; an unknown id shows everything.
    /// Chats waiting for an answer from you (approval, question, plan review) on this Mac.
    var waitingChats: Set<String> { Set(prompts.compactMap(\.agentId)) }
    /// Composer Plus view options for the list (kept on this iPhone): Active in the last 2 hours, Order by status.
    @Published var recentOnly = UserDefaults.standard.bool(forKey: "recentProjects") { didSet { UserDefaults.standard.set(recentOnly, forKey: "recentProjects") } }
    @Published var byStatus = UserDefaults.standard.bool(forKey: "statusOrder") { didSet { UserDefaults.standard.set(byStatus, forKey: "statusOrder") } }
    /// dsh's "Group by → In one list" (this iPhone only): every chat in one list, not under its project.
    @Published var oneList = UserDefaults.standard.bool(forKey: "sessionsOneList") { didSet { UserDefaults.standard.set(oneList, forKey: "sessionsOneList") } }

    func sessionGroups(project: String? = nil, now: Date = .now) -> [(title: String, items: [Sess], path: String?)] {
        // newest activity first inside each group, like the desktop sidebar; pinned keeps the user's pin order
        // Sets, not arrays: this runs on each render of Sessions (sets keep it linear in the number of chats).
        let only = workspaces.first { $0.id == project }.map { Set($0.sessions) }
        let wait = waitingChats, busy = runningIds(sessions), pins = Set(pinned), arch = Set(archived)
        // Assistant apart from chats: the assistant chat is not in the list (the Assistant tab opens it; search finds it).
        let apart = assistantApart ? botId : nil
        var roots = sessions.filter { $0.parent == nil && $0.id != apart && (only?.contains($0.id) ?? true) }.sorted { ($0.updated ?? .distantPast) > ($1.updated ?? .distantPast) }
        // view only, as on the desktop: a stable sort keeps the newest first inside each rank
        if byStatus { roots = roots.enumerated().sorted { a, b in
            let (x, y) = (statusRank(a.element, busy: busy, waiting: wait, finished: finished), statusRank(b.element, busy: busy, waiting: wait, finished: finished))
            return x != y ? x < y : a.offset < b.offset }.map(\.element) }
        let rest = roots.filter { !pins.contains($0.id) && !arch.contains($0.id) }
        let byId = Dictionary(roots.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        var out: [(String, [Sess], String?)] = [(String(localized: "Pinned"), pinned.compactMap { byId[$0] }, nil)]
        if oneList {
            // No projects here, so the 2-hour filter keeps each recent chat (by project it keeps whole projects).
            let recent = { (s: Sess) in !self.recentOnly || recentChat(s, busy: busy, now: now, open: self.current, waiting: wait, finished: self.finished) }
            out.append((String(localized: "All sessions"), rest.filter(recent), nil))
            out.append((String(localized: "Archived"), roots.filter { arch.contains($0.id) && recent($0) }, nil))
            return out.filter { !$0.1.isEmpty }.map { (title: $0.0, items: $0.1, path: $0.2) }
        }
        var used = Set<String>()
        for w in workspaces { let ids = Set(w.sessions), s = rest.filter { ids.contains($0.id) }; used.formUnion(s.map(\.id)); out.append((w.title, s, w.path)) }
        out.append((String(localized: "Ungrouped"), rest.filter { !used.contains($0.id) }, nil))
        out.append((String(localized: "Archived"), roots.filter { arch.contains($0.id) }, nil))
        // A project stays when one of its chats is recent; then the whole project shows, as on the desktop.
        if recentOnly { out = out.filter { $0.0 == String(localized: "Pinned") || $0.1.contains { recentChat($0, busy: busy, now: now, open: current, waiting: wait, finished: finished) } } }
        return out.filter { !$0.1.isEmpty }.map { (title: $0.0, items: $0.1, path: $0.2) }
    }

    /// Instant title filter while typing; server search adds content hits after a pause.
    func titleMatches(_ q: String, project: String? = nil) -> [Sess] {
        let q = q.trimmingCharacters(in: .whitespaces)
        guard !q.isEmpty else { return [] }
        let only = workspaces.first { $0.id == project }
        return sessions.filter { $0.parent == nil && (only?.sessions.contains($0.id) ?? true) && $0.title.localizedStandardContains(q) }
            .sorted { ($0.updated ?? .distantPast) > ($1.updated ?? .distantPast) }
    }

    /// Actions that wait for the Mac now. While one takes longer than 0.4 s, `waitShown` puts up the WaitPill.
    @Published private(set) var waiting = 0 { didSet { if waiting == 0 { waitShown = false } } }
    @Published private(set) var waitShown = false
    private var waitGen = 0
    /// Messages sent from this iPhone that the Mac did not show yet (each chat shows its own, faded, with "Sending…").
    @Published var outgoing: [Outgoing] = []
    /// A chat opened and its messages are on the way: the chat shows a spinner, not the empty-chat screen.
    @Published var loadingChat = false
    /// `waits: false`: the action shows its own progress (a message's "Sending…" bubble).
    func run(waits: Bool = true, _ op: @escaping @MainActor () async throws -> Void) {
        if waits {
            waiting += 1
            if waiting == 1 {
                // A quick answer shows nothing; a new wait that starts later gets its own 0.4 s.
                waitGen += 1; let gen = waitGen
                Task { try? await Task.sleep(for: .milliseconds(400)); if gen == waitGen, waiting > 0 { waitShown = true } }
            }
        }
        Task {
            defer { if waits { waiting -= 1 } }
            do { try await op() } catch is CancellationError {} catch { self.error = userText(error) }
        }
    }

    private func http(_ fp: String) -> URLSession {
        if urlSession == nil || fp != sessionFp {
            urlSession?.invalidateAndCancel()
            urlSession = URLSession(configuration: .ephemeral, delegate: Pinner(fp: fp), delegateQueue: nil); sessionFp = fp
        }
        return urlSession!
    }

    private func addrs(_ host: String, _ ts: String?) -> [(String, Route)] { addressOrder(host: host, ts: ts, onWiFi: onWiFi, last: route) }

    /// `wait`: a model call on the Mac (Improve prompt) that answers only at its end: one address (the one that worked last),
    /// with this time-out. Not the 5 s fallback: a slow answer is not a dead address, and a second try would find the
    /// Mac's first call still running.
    private func call(_ path: String, _ body: Any?, get: Bool = false, wait: TimeInterval? = nil) async throws -> Any? {
        let (d, code) = try await fetchMac(path, body, get: get, wait: wait)
        let json = try? JSONSerialization.jsonObject(with: d)
        guard code == 200 else {
            let m = ((json as? J)?["error"] as? String) ?? "HTTP \(code)"
            if m == "DSH host unavailable" { upstream = "disconnected"; throw Fail(String(localized: "DSH is closed or restarting on your Mac. Try again in a moment.")) }
            throw Fail(gatewayText(code, m), status: code)
        }
        return json
    }
    /// One request to the paired Mac (the address fallback of `call`): the answer's bytes and HTTP status. A 401 forgets the
    /// pairing (revoked or expired).
    private func fetchMac(_ path: String, _ body: Any?, get: Bool = false, wait: TimeInterval? = nil) async throws -> (Data, Int) {
        guard let p = pairing else { throw Fail(String(localized: "Not paired")) }
        let all = addrs(p.host, p.ts)
        let list = wait == nil ? all : [all.first { $0.1 == route } ?? all[0]]
        var got: (Data, URLResponse)?
        var fails: [String] = []
        for (n, (host, rt)) in list.enumerated() {
            // Switched Macs: stop here. A fallback try would rebuild the shared URLSession with the old pin and cancel
            // the new Mac's requests.
            guard activeFp == p.fp else { throw CancellationError() }
            var r = URLRequest(url: URL(string: "https://\(host):\(p.port)\(path)")!)
            if let wait { r.timeoutInterval = wait } else if let t = requestTimeout(last: n == list.count - 1) { r.timeoutInterval = t }
            r.setValue("Bearer \(p.token)", forHTTPHeaderField: "Authorization")
            if let body, !get {
                r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type")
                r.httpBody = try JSONSerialization.data(withJSONObject: body)
            }
            // Only a change is written: every Client write redraws every view that observes it.
            do { got = try await http(p.fp).data(for: r); if activeFp == p.fp { rememberRoute(rt); if lastFail != nil { lastFail = nil } }; break }
            catch let e as URLError {
                fails.append("\(rt == .lan ? "LAN" : "Tailscale") \(host): \(failText(e))")
                if n == list.count - 1 { if activeFp == p.fp { lastFail = fails.joined(separator: "\n") }; throw e }
            }
        }
        guard let (d, resp) = got else { throw Fail("Unreachable") }
        // The user may have switched Macs while this request ran: its answer must not touch the Mac now on screen.
        guard activeFp == p.fp else { throw CancellationError() }
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if code == 401 { forget(String(localized: "This iPhone was revoked or its token expired. Pair again."), fp: p.fp) }
        return (d, code)
    }

    func rpc(_ method: String, _ args: J = [:]) async throws -> Any? {
        let o = try await call("/api/" + method, ["type": "client-request", "rpcId": UUID().uuidString, "method": method, "payload": ["args": args]]) as? J
        guard let res = o?["result"] as? J else { throw Fail("Bad response") }
        if res["ok"] as? Bool == true { return res["value"] }
        throw Fail(((res["error"] as? J)?["message"] as? String) ?? "Request failed")
    }

    // MARK: Composer Plus (the plugin's own routes through the gateway: /plus/<name>)

    /// GET with a query, or POST with a JSON body. An older plugin without the route answers 404: the caller hides it.
    func plusCall(_ name: String, query: [String: String] = [:], body: J? = nil, wait: TimeInterval? = nil) async throws -> J {
        var c = URLComponents(); c.path = "/plus/" + name
        if !query.isEmpty { c.queryItems = query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } }
        return try await call(c.percentEncodedPath + (c.percentEncodedQuery.map { "?" + $0 } ?? ""), body, get: body == nil, wait: wait) as? J ?? [:]
    }

    /// Do not use memory in this chat (`/plus/memory-chat`): nil while unknown, an older Mac, or Project memory off.
    @Published var memoryChatOff: Bool?
    /// One change at a time: the menu item is off while one runs.
    @Published private(set) var memoryChatBusy = false
    /// Suggest for memory shows for this chat: Project memory is on and used in it (not a subagent chat).
    func loadMemoryChat(_ sid: String) async {
        guard plus.contains("memory-chat"), let o = try? await plusCall("memory-chat", query: ["sessionId": sid]), current == sid, !memoryChatBusy else { if !plus.contains("memory-chat") { memoryChatOff = nil }; return }
        memoryChatOff = memoryChatState(o)
    }
    func setMemoryChat(_ off: Bool) async {
        guard let sid = current, !memoryChatBusy else { return }
        memoryChatBusy = true
        defer { memoryChatBusy = false }
        do { let o = try await plusCall("memory-chat", body: ["sessionId": sid, "off": off], wait: 30); if current == sid { memoryChatOff = o["off"] as? Bool == true } }
        catch { self.error = userText(error) }
    }

    // MARK: Diff notes (Composer Plus `diffComments`)

    /// Each chat's notes on Changes diffs, until Send or Clear. In memory: the Mac keeps its own tray in its browser.
    @Published var diffNotes: [String: [DiffNote]] = [:]
    /// Add a note; false when it is empty or the chat has 50 notes (the Mac's limits; a note at most 2,000 characters).
    @discardableResult func addDiffNote(_ sid: String, path: String, row: (line: String, old: Int?, new: Int?), note: String) -> Bool {
        let t = String(note.trimmingCharacters(in: .whitespacesAndNewlines).prefix(2000))
        guard !t.isEmpty, (diffNotes[sid]?.count ?? 0) < 50, let line = row.new ?? row.old else { return false }
        diffNotes[sid, default: []].append(DiffNote(path: path, side: row.new == nil ? "old" : "new", line: line, text: row.line, note: t))
        return true
    }
    /// Send to composer: the notes after the chat's draft (an empty line between), then the tray empties.
    func sendDiffNotes(_ sid: String) {
        guard let notes = diffNotes[sid], !notes.isEmpty else { return }
        setDraft(sideBackDraft(draft(sid), diffNotesText(notes)), sid)
        diffNotes[sid] = nil
        draftPushed += 1
    }
    /// → of the Status sheet (the Mac's Write in the message box): the row's text after the chat's draft, on its own line
    /// (`appendLine`, as the web panel). Nothing is sent and the Mac gets no call.
    func writeDraft(_ text: String, _ sid: String) {
        setDraft(appendLine(draft(sid), text), sid)
        draftPushed += 1
    }
    /// A sheet wrote the open chat's draft (Diff notes → Send, Status →): the composer reads the draft again.
    @Published var draftPushed = 0

    // MARK: Side chat (Composer Plus `sideChat`)

    /// The open chat's parent when it is a side chat (the Mac's GET answers), else nil.
    @Published var sideParent: String?
    /// One start or Bring back at a time (rule 7): the buttons and a second tap all check it.
    @Published private(set) var sideBusy = false
    private func loadSide(_ sid: String) async {
        guard plus.contains("side-chat") else { sideParent = nil; return }
        let o = try? await plusCall("side-chat", query: ["sessionId": sid])
        if current == sid { sideParent = o?["parent"] as? String }
    }
    /// Start a side chat with `text`; the phone opens it. Nil when it did not start (the reason is in `error`).
    func startSide(_ sid: String, _ text: String) async -> String? {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard plus.contains("side-chat"), !sideBusy, !t.isEmpty, t.utf16.count <= 8000 else { return nil }
        sideBusy = true
        defer { sideBusy = false }
        do {
            // The start makes a chat on the Mac: it runs to its end there.
            let o = try await plusCall("side-chat", body: ["sessionId": sid, "text": t], wait: 60)
            guard let id = o["sessionId"] as? String else { return nil }
            open(id)
            return id
        } catch { self.error = userText(error); return nil }
    }
    /// Bring back: read the side chat again, open its parent and put the text after the parent's draft.
    func bringBack(_ sid: String) async {
        guard plus.contains("side-chat"), !sideBusy else { return }
        sideBusy = true
        defer { sideBusy = false }
        do {
            let o = try await plusCall("side-chat", query: ["sessionId": sid])
            guard let parent = o["parent"] as? String else { return }
            let text = sideBackText(o["messages"] as? [J] ?? [])
            guard !text.isEmpty else { return }
            setDraft(sideBackDraft(draft(parent), text), parent)
            open(parent)
        } catch { self.error = userText(error) }
    }

    private func loadRollback(_ sid: String) async {
        guard plus.contains("rollback"), let o = try? await plusCall("rollback", query: ["sessionId": sid]), current == sid else { return }
        rollbackOn = o["on"] as? Bool == true && o["rewind"] as? Bool != true
        redoOffer = o["redo"] as? Int
        noteMoved(o["moved"] as? Double) // before optionsFrom: an ended approval never shows
        // Option buttons: where a fork's own events start (an older Mac does not send it: 0).
        optionsFrom = max(0, o["inherited"] as? Int ?? 0)
    }
    /// When the work of the open chat moved to another chat (the Mac's rollback route, `moved`, in ms; 0 or no field: it did
    /// not). The newest move stays: an answer that started before it does not bring an ended approval back. A time that is
    /// still to come (the Mac's clock went back) does not stay: it would hide a later move, as on the Mac (movedOf).
    @Published private(set) var movedAt: Date? { didSet { approvalRead = nil } }
    func noteMoved(_ ms: Double?) {
        guard let ms, ms > 0 else { return }
        let t = Date(timeIntervalSince1970: ms / 1000)
        if movedAt.map({ t > $0 || $0 > Date() }) ?? true { movedAt = t }
    }

    // MARK: Option buttons (Composer Plus `optionPicks`)

    /// The open chat's first own event (a fork starts with its parent's events). nil until the Mac's rollback route
    /// answered for this chat: until then no option buttons, so a fork never offers its parent's options (rule 10).
    @Published var optionsFrom: Int?
    /// One pick per chat at a time (rule 7): the buttons and a second tap both check it.
    @Published var optionBusy = Set<String>()
    /// The answer that was picked in each chat: its buttons stay off until a newer turn (or a rollback of the pick).
    @Published var optionPicked: [String: OptionOffer] = [:]
    /// The options of the open chat's last answer, when the chat is idle and they are not picked: nil otherwise.
    var optionOffer: OptionOffer? {
        guard let sid = current, currentSess?.parent == nil, !running, let from = optionsFrom, let o = chatOffer(events, from: from, quiet: sid == botId),
              optionsOpen(sid, o) || optionBusy.contains(sid) else { return nil }
        return o
    }
    func optionsOpen(_ sid: String, _ o: OptionOffer) -> Bool {
        !optionBusy.contains(sid) && !(optionPicked[sid].map { $0.seq == o.seq && $0.latest == o.latest } ?? false)
    }
    /// Sends option `n` of `offer` as your message `Option n: <item>`; nothing while a pick of this chat runs or when
    /// this answer was picked. A failed send leaves the buttons on (the error shows as for any send).
    func pickOption(_ offer: OptionOffer, _ n: Int) async throws {
        guard let sid = current, let o = offer.options.first(where: { $0.n == n }), optionsOpen(sid, offer) else { return }
        optionBusy.insert(sid)
        defer { optionBusy.remove(sid) }
        try await prompt("Option \(n): \(o.text)", images: [])
        optionPicked[sid] = offer
    }
    /// Approve button (Composer Plus `approveButton`): the open chat's approvals that still wait (`chatApprovals`), also
    /// while the chat runs, as on the Mac. Not in a subagent chat and not before the Mac told where a fork's own events
    /// start. Each approval leaves on its own (sent or expired); the others stay.
    var approvalOffer: ApprovalOffer? {
        guard let sid = current, currentSess?.parent == nil, let from = optionsFrom else { return nil }
        if approvalRead?.from != from { approvalRead = (from, chatApprovals(events, from: from, moved: movedAt)) }
        let now = Date(), sent = approvalsSent[sid] ?? [:]
        let items = (approvalRead?.offer?.items ?? []).filter { a in a.until.map { $0 > now } ?? true && (sent[Self.approvalID(a)]?.first ?? -1) < Double(a.from) }
        return items.isEmpty ? nil : ApprovalOffer(items: items)
    }
    /// The approvals that this phone sent in the last day: chat → approval → [answer, time of the send]. Kept on the phone:
    /// dsh's queue can hold the message for some time, and a new start must not offer the approval again.
    @Published private(set) var approvalsSent = Client.freshApprovals(UserDefaults.standard.dictionary(forKey: "approvalsSent") as? [String: [String: [Double]]] ?? [:]) {
        didSet { UserDefaults.standard.set(approvalsSent, forKey: "approvalsSent") }
    }
    private static func freshApprovals(_ all: [String: [String: [Double]]]) -> [String: [String: [Double]]] {
        all.mapValues { $0.filter { $0.value.count == 2 && $0.value[1] + approvalTTL > Date().timeIntervalSince1970 } }.filter { !$0.value.isEmpty }
    }
    /// A live deploy line is named by its product: a sent one takes the other lines for that product with it.
    private static func approvalID(_ a: Approval) -> String { sha256Hex(Data((a.deploy.map { "t:\($0)" } ?? a.key).utf8)) }
    /// Sends the sentence of `approval` exactly as your message (Auto review accepts an approval only from your message).
    /// One send per chat at a time, never the same approval twice; a failed send keeps it, and the others stay.
    /// `sid`: the chat whose button was tapped. The approval must still wait now: a newer block for it, your message that
    /// takes it back or another chat on screen while the confirmation showed sends nothing. A move of the work by Damon or
    /// on the Mac changes nothing in this chat, so the phone asks the Mac first (3 s, as on the Mac), and an approval from
    /// before the move is not sent. A Mac that does not answer never blocks the send.
    func approve(_ sid: String, _ approval: Approval) async throws {
        guard current == sid, !optionBusy.contains(sid), approvalOffer?.items.contains(approval) == true else { return }
        optionBusy.insert(sid)
        defer { optionBusy.remove(sid) }
        if plus.contains("rollback"), let o = try? await plusCall("rollback", query: ["sessionId": sid], wait: 3), current == sid { noteMoved(o["moved"] as? Double) }
        guard current == sid, approvalOffer?.items.contains(approval) == true else { return }
        try await prompt(approval.sentence, images: [])
        noteApproved(sid, approval)
    }
    func noteApproved(_ sid: String, _ approval: Approval) {
        var all = Self.freshApprovals(approvalsSent)
        all[sid, default: [:]][Self.approvalID(approval)] = [Double(approval.from), Date().timeIntervalSince1970]
        approvalsSent = all
    }
    /// The Composer Plus language of the Mac on screen (`/me` `lang`, the UI language that dsh reported); nil for an older Mac.
    /// Tether's words follow it (`uiLanguage`). It is kept, so the next start shows the same language at once.
    @Published var macLang: String? = underTests ? nil : UserDefaults.standard.string(forKey: "macLang") {
        didSet { UserDefaults.standard.set(macLang, forKey: "macLang"); uiStrings = uiBundle(uiLanguage(macLang: macLang)) }
    }
    /// The locale of Tether's views: the language of the table, the phone's region (dates, numbers).
    var uiLocale: Locale { Locale(identifier: uiLanguage(macLang: macLang) + (Locale.current.region.map { "_" + $0.identifier } ?? "")) }

    // MARK: Next waiting chat (Composer Plus `nextWaiting`)

    /// When this iPhone first saw each wait (`waitingOrder`): kept while the app runs.
    private var waitSeen: [String: Date] = [:]
    /// The chats that wait for you, next first, without the chat on screen.
    func nextWaiting(now: Date = .now) -> [Waiting] {
        waitingOrder(prompts: prompts, finished: finished, sessions: sessions, open: onScreen, seen: &waitSeen, now: now)
    }
    /// Opens the next chat that waits for you; nothing when none waits.
    func openNextWaiting() {
        guard let next = nextWaiting().first else { return }
        open(next.id)
    }
    /// Redo (Turn rollback): the rollback marker seq that the Mac offers to redo; nil = no offer.
    @Published var redoOffer: Int?
    /// The Redo offer on screen: hidden while the chat runs and after anything comes after the rollback.
    var redoSeq: Int? { currentSess?.parent == nil ? redoShown(offer: redoOffer, events: events, running: running) : nil }
    /// One redo at a time: the buttons are off and a second call does nothing while one runs.
    @Published private(set) var redoing = false
    /// What a redo with files would change: `nil` = that rollback kept no files.
    func redoPreview(_ marker: Int) async throws -> [(path: String, action: String, changed: Bool)]? {
        guard let sid = current else { return nil }
        let o = try await plusCall("rollback", body: ["sessionId": sid, "redo": marker, "preview": true])
        guard let files = o["files"] as? [J] else { return nil }
        return files.compactMap { f in (f["path"] as? String).map { ($0, f["action"] as? String ?? "restore", f["changed"] as? Bool == true) } }
    }
    /// Redo: the Mac starts a new chat from just before the rollback (with `files`, the files come back too) and the phone
    /// opens it. The rolled-back chat stays as it is. Answers the files that stayed as they are (changed or skipped).
    func redo(_ marker: Int, files: Bool, overwrite: Bool) async throws -> [String] {
        guard !redoing, let sid = current else { return [] }
        redoing = true
        defer { redoing = false }
        let o = try await plusCall("rollback", body: ["sessionId": sid, "redo": marker, "files": files, "overwrite": overwrite])
        if redoOffer == marker { redoOffer = nil }
        let f = o["files"] as? J
        let kept = (f?["changed"] as? [String] ?? []) + (f?["skipped"] as? [J] ?? []).compactMap { $0["path"] as? String }
        if let new = o["sessionId"] as? String { try? await loadSessions(); open(new) }
        return kept
    }

    /// Mark all as read: the green dots of these chats go here and in the Mac's unread list (the other phones too).
    func markAllRead(_ ids: [String]) async throws {
        guard plus.contains("unread"), !ids.isEmpty else { return }
        _ = try await plusCall("unread", body: ["sessionIds": ids])
        finished.subtract(ids)
    }

    /// Open message (Copy message link): the chat opens and scrolls to the message. Not in the list: a short notice.
    @Published var jump: Jump?
    func openMessage(_ sessionId: String, seq: Int) {
        guard sessions.contains(where: { $0.id == sessionId }) else { error = String(localized: "This message is not in the chat any more."); return }
        if current != sessionId || path.isEmpty { open(sessionId) }
        jump = Jump(sessionId: sessionId, seq: seq)
    }
    /// What a rollback with files would change: nil = no git or no snapshot (then only "Chat only").
    func rollbackPreview(_ seq: Int) async throws -> [(path: String, action: String)]? {
        guard let sid = current else { return nil }
        let o = try await plusCall("rollback", body: ["sessionId": sid, "seq": seq, "preview": true])
        guard o["git"] as? Bool == true, o["snapshot"] as? Bool == true else { return nil }
        return (o["files"] as? [J] ?? []).compactMap { f in (f["path"] as? String).map { ($0, f["action"] as? String ?? "restore") } }
    }
    /// Takes the message and everything after it out of the chat (the Mac draws a marker; the follow stream brings it).
    /// Returns the message's text for the composer, and the files that were not put back.
    func rollback(_ seq: Int, files: Bool) async throws -> (text: String, skipped: [String], attachments: Int) {
        guard let sid = current else { return ("", [], 0) }
        let o = try await plusCall("rollback", body: ["sessionId": sid, "seq": seq, "files": files])
        let skipped = ((o["files"] as? J)?["skipped"] as? [J] ?? []).compactMap { $0["path"] as? String }
        if current == sid, let m = o["markerSeq"] as? Int { redoOffer = m }
        return (o["text"] as? String ?? "", skipped, o["attachments"] as? Int ?? 0)
    }

    /// One-click Continue: the turn goes on from where it stopped, without a chat message.
    func continueTurn() async throws {
        guard let sid = current, let after = continueSeq else { return }
        continueSeq = nil // one tap; the next turn/start or turn/end sets it again
        do { _ = try await plusCall("continue", body: ["sessionId": sid, "afterSeq": after]) }
        catch { continueSeq = continueAfter(events); throw error }
    }

    /// Asks the Mac for a guess of the next message after the chat's last finished turn. The Mac answers 409 while the
    /// feature is off (or the chat moved on); then nothing shows. Only one call per finished turn.
    func loadPrediction() {
        guard plus.contains("predict"), let sid = current, currentSess?.parent == nil, let seq = predictAfter(events) else { return }
        // Option buttons offer the next step: no guess (and no model call) for that answer.
        if let o = chatOffer(events, from: optionsFrom ?? 0, quiet: sid == botId), optionsOpen(sid, o) { return }
        let key = "\(sid):\(seq)"
        guard predicted != key else { return }
        predicted = key
        Task { @MainActor in
            guard let o = try? await plusCall("predict", body: ["sessionId": sid, "afterSeq": seq]), current == sid,
                  o["afterSeq"] as? Int == seq, predictAfter(events) == seq, let t = o["text"] as? String, !t.isEmpty else { return }
            prediction = (seq, t)
        }
    }

    /// Complete while typing (Composer Plus, switched on in the Mac's Settings): the words that may come after `typed`.
    /// nil when the Mac has it off (409), an older plugin has no route (404), or the answer is for other text.
    func complete(_ typed: String) async -> String? {
        guard plus.contains("complete"), let sid = current, currentSess?.parent == nil, completable(typed) else { return nil }
        guard let o = try? await plusCall("complete", body: ["sessionId": sid, "text": typed]), current == sid,
              o["text"] as? String == typed, let rest = o["completion"] as? String, !rest.trimmingCharacters(in: .whitespaces).isEmpty else { return nil }
        return rest
    }

    /// Improve prompt (Composer Plus): the Mac rewrites `draft` as a clearer prompt with this chat and its project as context.
    /// nil when the answer is for other text or is empty; throws the Mac's error (shown to the user).
    func improve(_ draft: String) async throws -> String? {
        guard plus.contains("improve"), let sid = current, currentSess?.parent == nil, improvable(draft) else { return nil }
        // The Mac's call can take up to 120 s (a reasoning model); a Cancel closes the request and the gateway stops it.
        let o = try await plusCall("improve", body: ["sessionId": sid, "text": draft], wait: 130)
        guard current == sid, o["text"] as? String == draft, let t = o["improved"] as? String, !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        return t
    }

    /// Delete chat: the chat stops and its history (with its subagent chats) goes to the Mac's Trash.
    func deleteChat(_ id: String) async throws {
        _ = try await plusCall("delete-chat", body: ["sessionId": id])
        if current == id { path = [] }
        try await loadSessions()
    }

    /// Allow for this chat: grants come from the Mac (the desktop and the phone share them).
    /// Grant changes started on this phone. A read answer that comes after a change started is older than that change's
    /// answer: it is dropped, so a slow read never brings back a revoked grant or removes a new one.
    private var grantWrites = 0
    func loadGrants() async {
        let mine = grantWrites
        guard let o = try? await plusCall("grants"), mine == grantWrites else { return }
        grants = o.compactMapValues { $0 as? [String] }
    }
    func allowForChat(_ p: Prompt) async throws {
        guard let sid = p.agentId, let tool = p.request["toolName"] as? String else { return }
        try await answer(p, "allowed-once") // first the answer, then the grant: a failed answer grants nothing
        try await writeGrants(["action": "grant", "sessionId": sid, "tool": tool])
    }
    func revokeGrants(_ sid: String) async throws { try await writeGrants(["action": "revoke", "sessionId": sid]) }
    private func writeGrants(_ body: J) async throws {
        grantWrites += 1
        let mine = grantWrites
        let o = try await plusCall("grants", body: body)
        if mine == grantWrites { grants = o.compactMapValues { $0 as? [String] } }
    }

    /// Reject with note (Composer Plus on the Mac does the same): the note goes first as a steer into the waiting turn,
    /// then the approval gets "rejected". The model reads the rejection and the note in one step. A failed steer rejects
    /// nothing (the sheet stays); one rejection per request at a time.
    @Published var rejectingNote: Set<String> = []
    private var noteSent: Set<String> = []
    func rejectWithNote(_ p: Prompt, _ text: String) async throws {
        guard let r = Self.rejectNoteRequest(p, text), !rejectingNote.contains(p.id) else { return }
        rejectingNote.insert(p.id); defer { rejectingNote.remove(p.id) }
        if !noteSent.contains(p.id) {
            _ = try await rpc("session/prompt", ["request": r])
            noteSent.insert(p.id)
        }
        try await answer(p, "rejected")
        noteSent.remove(p.id)
    }
    static let rejectNoteMax = 4000
    /// The steer of a note: nil for a prompt that is not an approval of a chat, or for an empty note.
    static func rejectNoteRequest(_ p: Prompt, _ text: String) -> J? {
        let t = String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(rejectNoteMax))
        guard p.event == "approval/request", let sid = p.agentId, !t.isEmpty else { return nil }
        return ["requestId": UUID().uuidString, "sessionId": sid, "mode": "steer", "content": promptContent(t, images: [], receipts: [])]
    }

    /// Secret input (Composer Plus `secretInput`): the agent's `request_secret` call waits for a value. The phone reads the
    /// chat's open request from the Mac and sends the value (or Decline) once; the agent gets only a file path on the Mac.
    struct SecretAsk: Equatable, Identifiable { let sessionId: String, askId: String, callId: String, label: String, purpose: String; var id: String { askId } }
    @Published var secretAsk: SecretAsk?
    @Published var secretBusy = false
    static let secretMax = 8192
    /// The call id of the open chat's `request_secret` call that has no result yet, while the turn runs.
    var secretWaiting: String? {
        running ? transcript.last(where: { $0.kind == .tool && $0.tool == "request_secret" && $0.output == nil })?.callId : nil
    }
    /// The Mac's open request for `callId` from its `GET secret-answer` answer (`{asks: [{askId, callId, label, purpose}]}`).
    static func secretAsk(_ o: J, sessionId: String, callId: String) -> SecretAsk? {
        guard let a = (o["asks"] as? [J])?.first(where: { $0["callId"] as? String == callId }), let id = a["askId"] as? String else { return nil }
        return SecretAsk(sessionId: sessionId, askId: id, callId: callId, label: a["label"] as? String ?? "", purpose: a["purpose"] as? String ?? "")
    }
    /// The answer body: nil value = Decline; nil for an empty, too long or NUL value (the Mac refuses those too).
    static func secretBody(_ a: SecretAsk, value: String?) -> J? {
        guard let value else { return ["sessionId": a.sessionId, "askId": a.askId, "decline": true] }
        guard !value.isEmpty, value.count <= secretMax, !value.contains("\0") else { return nil }
        return ["sessionId": a.sessionId, "askId": a.askId, "value": value]
    }
    /// Ask the Mac each second until it keeps the request of the waiting call (dsh shows the call a moment before).
    func watchSecret() async {
        guard plus.contains("secret-answer"), let sid = current, let callId = secretWaiting else { secretAsk = nil; return }
        if secretAsk?.callId == callId { return }
        secretAsk = nil
        while !Task.isCancelled, current == sid, secretWaiting == callId {
            if let o = try? await plusCall("secret-answer", query: ["sessionId": sid]), current == sid, secretWaiting == callId,
               let a = Self.secretAsk(o, sessionId: sid, callId: callId) { secretAsk = a; return }
            try? await Task.sleep(for: .seconds(1))
        }
    }
    /// Save (value) or Decline (nil), one answer at a time. One address only (`wait`): a second try on another address
    /// would send the value twice.
    /// true when the Mac took the answer; false when nothing went (another answer runs, or the value is not valid).
    @discardableResult
    func answerSecret(_ a: SecretAsk, value: String?) async throws -> Bool {
        guard !secretBusy, let body = Self.secretBody(a, value: value) else { return false }
        secretBusy = true; defer { secretBusy = false }
        _ = try await plusCall("secret-answer", body: body, wait: 15)
        if secretAsk == a { secretAsk = nil }
        return true
    }

    /// Plan mode: leave it as dsh's plan chip does.
    func leavePlan() async throws { try await execute("/plan off") }

    /// Queue reorder: one move at a time. The Mac's plugin moves the message itself (also with images); an older plugin
    /// without that route: the texts move through dsh's edit, and on a failure the done edits go back.
    @Published var movingQueue = false
    /// Which rows can move: your own messages with the Mac's route, else text rows only.
    func canMoveQueued(from: Int, to: Int) -> Bool {
        let rows = inbox["next-turn"] ?? []
        guard from != to, rows.indices.contains(from), rows.indices.contains(to) else { return false }
        if plus.contains("queue-move") { return rows[min(from, to)...max(from, to)].allSatisfy { ($0["source"] as? J)?["kind"] as? String == "user" } }
        return queueMove(rows.map { queueText($0) }, from: from, to: to) != nil
    }
    func moveQueued(from: Int, to: Int) async throws {
        let rows = inbox["next-turn"] ?? []
        // Not while a queued message is edited: a move (or its text rewrite) would change the message under the editor.
        guard !movingQueue, editingQueued == nil, canMoveQueued(from: from, to: to), let sid = current, let item = rows[from]["id"] as? String else { return }
        if plus.contains("queue-move") {
            movingQueue = true; defer { movingQueue = false }
            do { _ = try await plusCall("queue-move", body: ["sessionId": sid, "itemId": item, "to": to, "before": rows.compactMap { $0["id"] as? String }]) }
            catch { throw Fail(String(localized: "Reorder failed: a message may have already started sending.")) }
            return
        }
        guard let changes = queueMove(rows.map { queueText($0) }, from: from, to: to) else { return }
        movingQueue = true; defer { movingQueue = false }
        var done: [(row: Int, next: String, prev: String)] = []
        let edit = { (i: Int, t: String) async throws in
            guard let id = rows[i]["id"] as? String else { throw Fail("Bad queue item") }
            try await self.updateQueue(id, ["kind": "edit", "content": [["type": "text", "text": t]]])
        }
        do { for c in changes { try await edit(c.row, c.next); done.append(c) } }
        catch {
            for c in done.reversed() { try? await edit(c.row, c.prev) }
            throw Fail(String(localized: "Reorder failed: a message may have already started sending."))
        }
    }

    /// Queue edit: the queued message whose editor is open (`open`) or whose save runs (`saving`). Meanwhile nothing else
    /// changes that message (no Send now, no Remove, no second editor or save) and no queue move runs; a running move
    /// keeps the editor closed. `session`: the chat of the message, so a save goes to that chat.
    struct QueuedEdit: Equatable { let id: String; let session: String; var saving = false; var open = true }
    @Published private(set) var editingQueued: QueuedEdit?
    /// The Mac's `queue-edit` route edits your own next-turn messages and keeps, removes and adds images and files.
    /// Without it (an older plugin) only dsh's own edit is safe, and that takes text only.
    func queueEditsAttachments(_ item: J) -> Bool {
        guard plus.contains("queue-edit"), (item["source"] as? J)?["kind"] as? String == "user", let id = item["id"] as? String else { return false }
        return (inbox["next-turn"] ?? []).contains { $0["id"] as? String == id }
    }
    /// Edit shows for a text-only message, and for a message with images or files only when the Mac can keep them.
    func queueEditable(_ item: J) -> Bool {
        guard item["id"] is String, let atts = queueAttachments(item["content"]) else { return false }
        return atts.isEmpty || queueEditsAttachments(item)
    }
    /// Opens the editor of this message. false while a move runs or a message is edited.
    func beginQueueEdit(_ item: J) -> Bool {
        guard editingQueued == nil, !movingQueue, let sid = current, let id = item["id"] as? String, queueEditable(item) else { return false }
        editingQueued = QueuedEdit(id: id, session: sid)
        return true
    }
    /// The editor closed (Save, Cancel, a swipe down, its view gone). A running save keeps the state until it ends.
    func endQueueEdit(_ id: String) {
        guard editingQueued?.id == id else { return }
        if editingQueued?.saving == true { editingQueued?.open = false } else { editingQueued = nil }
    }
    /// Saves the edited message. With images or files: the Mac's `queue-edit` route (new files are uploaded to the chat
    /// first); text only: dsh's own edit. false: nothing was sent (no editor open for it, or its save already runs).
    @discardableResult
    func saveQueued(_ item: J, text: String, keep: [String], images: [Data], files: [Attachment]) async throws -> Bool {
        guard let id = item["id"] as? String, let e = editingQueued, e.id == id, e.open, !e.saving else { return false }
        editingQueued?.saving = true
        defer {
            if editingQueued?.id == id { if editingQueued?.open == false { editingQueued = nil } else { editingQueued?.saving = false } }
            sendStatus = nil
        }
        let sid = e.session
        if keep.isEmpty, images.isEmpty, files.isEmpty {
            let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !t.isEmpty else { throw Fail(String(localized: "Write a message or keep an attachment.")) }
            try await queueAction(sid, id, ["kind": "edit", "content": [["type": "text", "text": t]]])
            editingQueued?.open = false // saved: the editor closes, and no second save goes while it animates out
            return true
        }
        guard plus.contains("queue-edit") else { throw Fail(String(localized: "The Mac cannot keep the images or files of a queued message. Update Composer Plus on the Mac.")) }
        var receipts: [String] = []
        for f in files {
            sendStatus = String(localized: "Uploading \(f.name)…")
            let v = try await rpc("fileUploads/upload", ["agentId": sid, "request": ["data": f.data.base64EncodedString(), "name": f.name]]) as? J
            guard let r = v?["receiptId"] as? String else { throw Fail(String(localized: "Upload failed: \(f.name)")) }
            receipts.append(r)
        }
        sendStatus = nil
        guard let content = queueEditContent(original: item["content"], text: text, keep: keep, newImages: images, newFiles: receipts) else {
            throw Fail(String(localized: "Write a message or keep an attachment."))
        }
        // One address with a long time-out: the 5 s fallback to a second address would find this save still running on the
        // Mac (409, "a queue change … is already running") and show a false error.
        // `seen`: the message as the editor opened it (the Mac refuses a message that changed since then).
        _ = try await plusCall("queue-edit", body: ["sessionId": sid, "itemId": id, "content": content, "seen": queueEditSeen(item["content"])], wait: 60)
        editingQueued?.open = false
        return true
    }

    // MARK: Pairing

    /// Starts one pairing. Every entry point (scanner, pasted link, Camera link) comes here, so a second pairing while
    /// one runs is refused. True when the Mac approved this iPhone; the Mac is then on screen.
    @discardableResult func pair(_ inv: Invite) async -> Bool {
        guard !pairPhase.busy else { return false }
        // Busy at once, before the task runs: a second tap in the same moment finds it busy.
        pairPhase = .connecting(shownName(inv))
        linkInvite = nil
        let t = Task { await runPair(inv) }
        pairTask = t
        defer { pairTask = nil }
        return await t.value
    }
    /// The iPhone stops waiting. The Mac page then says that this iPhone stopped waiting.
    func cancelPair() { pairTask?.cancel() }
    /// Back to the start screen after a failure.
    func resetPair() { if !pairPhase.busy { pairPhase = .idle } }
    /// A tether://pair link from the Camera app (or any app). It only fills the confirm card: nothing connects until
    /// the user taps Connect, so a link alone can never pair this iPhone with a Mac.
    func openPairLink(_ u: URL) {
        guard let inv = parseInvite(u.absoluteString) else { error = String(localized: "This pairing link is broken or not for a local network. Show a new code on the Mac."); return }
        guard !pairPhase.busy else { return }
        pairPhase = .idle; linkInvite = inv
        if pairing != nil { addingMac = true }
    }

    private func runPair(_ inv: Invite) async -> Bool {
        let name = shownName(inv)
        // The user looks at the Mac to click Approve: keep the screen on, and keep the request alive for a short time
        // if they leave the app. A dropped request makes the Mac's Approve card go away.
        UIApplication.shared.isIdleTimerDisabled = true
        var bg = UIBackgroundTaskIdentifier.invalid
        bg = UIApplication.shared.beginBackgroundTask(withName: "Pairing") { UIApplication.shared.endBackgroundTask(bg); bg = .invalid }
        defer { UIApplication.shared.isIdleTimerDisabled = false; if bg != .invalid { UIApplication.shared.endBackgroundTask(bg) } }
        do {
            let (d, status) = try await pairRequest(inv, name: name)
            let o = (try? JSONSerialization.jsonObject(with: d)) as? J
            guard status == 200, let o, let token = o["token"] as? String, token.count >= 40, let id = o["deviceId"] as? String else {
                pairPhase = .failed(pairFailText(status: status, error: o?["error"] as? String))
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                return false
            }
            let mac = (o["mac"] as? String).flatMap(macLabel) ?? inv.mac
            let p = Pairing(host: inv.host, port: inv.port, fp: inv.fp, token: token, deviceId: id, name: o["name"] as? String ?? "", expiresAt: o["expiresAt"] as? String ?? "", ts: inv.ts, mac: mac)
            pairings = upserted(pairings, p) // saved at once; the screen changes after the short "Connected" moment
            pairPhase = .done(knownAlias(pairings, inv) ?? mac ?? inv.host)
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            try? await Task.sleep(for: .seconds(1.2))
            adopt(p)
            pairPhase = .idle
            // A Mac without the user's own name: ask for one now, filled with the Mac's name. The short wait lets the
            // "Add a Mac" sheet close first; an alert does not show while a sheet closes.
            if pairing?.fp == p.fp, pairing?.label == nil {
                try? await Task.sleep(for: .seconds(0.6))
                if renamingMac == nil, let q = pairing, q.fp == p.fp, q.label == nil { renamingMac = q }
            }
            return true
        } catch {
            if Task.isCancelled || error is CancellationError { pairPhase = .idle; return false }
            pairPhase = .failed(userText(error))
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            return false
        }
    }

    /// One POST /pair per address (LAN first on Wi‑Fi). Each try has its own pinned session: the reconnect loop of
    /// another (or an out-of-date) pairing rebuilds the shared session, and that used to cancel this request while the
    /// Mac waited for Approve, so the Approve card went away.
    private func pairRequest(_ inv: Invite, name: String) async throws -> (Data, Int) {
        for (host, _) in addrs(inv.host, inv.ts) {
            let reached = Flag(), pin = Pinner(fp: inv.fp)
            pin.onTrusted = {
                guard !reached.on else { return }
                reached.on = true // at once, on the TLS callback: the watchdog below must not cancel a request the Mac holds
                Task { @MainActor in
                    self.pairPhase = .waiting(name, until: Date().addingTimeInterval(120)) // the gateway waits 120 s for Approve
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                }
            }
            let s = URLSession(configuration: .ephemeral, delegate: pin, delegateQueue: nil)
            defer { s.invalidateAndCancel() }
            var r = URLRequest(url: URL(string: "https://\(host):\(inv.port)/pair")!, timeoutInterval: 150)
            r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = try JSONSerialization.data(withJSONObject: ["code": inv.code, "name": UIDevice.current.name])
            // No TLS answer in 10 s: this address is dead. Try the next one instead of a 150 s wait.
            let watchdog = Task { try? await Task.sleep(for: .seconds(10)); if !Task.isCancelled, !reached.on { s.invalidateAndCancel() } }
            defer { watchdog.cancel() }
            do {
                let (d, resp) = try await s.data(for: r)
                return (d, (resp as? HTTPURLResponse)?.statusCode ?? 0)
            } catch {
                try Task.checkCancellation()
                if pin.rejected { throw Fail(String(localized: "This code doesn't match the Mac's certificate. Show a new code on the Mac and scan again.")) }
                if reached.on { throw Fail(String(localized: "The connection to the Mac broke while it waited for Approve. Scan the code again.")) }
            }
        }
        throw Fail(String(localized: "Can't reach \(name) at \(inv.host). Put this iPhone on the same Wi‑Fi as the Mac. If iOS asks to find devices on your local network, tap Allow."))
    }

    /// The new pairing goes on screen. An older entry for the same Mac (an old certificate) leaves this iPhone and
    /// gives its name to the new one.
    /// Its notification settings go to the new one too, when the new one has none yet.
    func adopt(_ p: Pairing) {
        let gone = replacedBy(pairings, p).subtracting([p.fp])
        let label = pairings.first { gone.contains($0.fp) && $0.label != nil }?.label
        let d = UserDefaults.standard
        for k in Client.notifyKeys where d.object(forKey: macKey(k, p.fp, legacy: legacyFp)) == nil {
            for fp in gone { if let v = d.object(forKey: macKey(k, fp, legacy: legacyFp)) { d.set(v, forKey: macKey(k, p.fp, legacy: legacyFp)); break } }
        }
        for fp in gone { for k in Client.perMacKeys { d.removeObject(forKey: macKey(k, fp, legacy: legacyFp)) } }
        pairings.removeAll { gone.contains($0.fp) }
        if let label, let i = pairings.firstIndex(where: { $0.fp == p.fp }), pairings[i].label == nil { pairings[i].label = label }
        switchMac(p.fp, force: true)
        addingMac = false
        tab = .assistant // after a pairing, Tether opens on the Assistant as at a start
    }

    /// Show another paired Mac: close this Mac's socket, clear everything on screen, load that Mac's own unread dots, and
    /// connect with that Mac's address, pin and token only. `force` reconnects even when it is already the active Mac.
    func switchMac(_ fp: String, force: Bool = false) {
        guard pairings.contains(where: { $0.fp == fp }), force || fp != activeFp else { return }
        closeScreen()
        activeFp = fp
        finished = Set(UserDefaults.standard.stringArray(forKey: key("finished")) ?? [])
        replyMarks = Client.loadReplyMarks(key("replyRead"))
        route = Client.savedRoute(UserDefaults.standard.string(forKey: key("route")))
        loadNotify()
        connect()
    }
    /// Damon's Mac switch (the Damon chat's top left, in place of Back): show that Mac and stay in Damon. The Damon tab
    /// opens that Mac's Damon chat when the Mac answers, or says that it is not connected or that its Assistant is off.
    func openDamon(on fp: String) {
        guard fp != activeFp, pairings.contains(where: { $0.fp == fp }) else { return }
        switchMac(fp)
        tab = .assistant
    }

    /// Drop the socket and every per-Mac value on screen. A stale reply from the old Mac checks `ws` / `current` and stops.
    private func closeScreen() {
        ws?.cancel(with: .goingAway, reason: nil); ws = nil; followId = nil
        urlSession?.invalidateAndCancel(); urlSession = nil // pooled TLS sockets belong to the old Mac's pin
        sessions = []; sessionsLoaded = false; transcript = []; clearLive(); running = false; prompts = []; branches = [:]; boardTask = nil; boardBack = false
        current = nil; path = []; goal = nil; state = .off; upstream = ""; route = nil; lastFail = nil; attempt = 0; probing = false; boardOn = nil
        outgoing = []; loadingChat = false; editingQueued = nil
        workspaces = []; pinned = []; archived = []; commands = []; catalog = []; presets = []; perms = []
        usage = nil; model = nil; defaultModel = nil; inbox = [:]; liveTodos = nil; contextWindow = nil; turnStartedAt = nil; hasOlder = false
        pushTask?.cancel(); macPush = false; pushOn = false; syncError = nil // the next Mac's /me tells (a token error is the iPhone's, not the Mac's)
    }

    /// Rename a paired Mac on this iPhone only; a blank name goes back to the name the Mac reports. A saved name stays
    /// when the Mac's own name changes later.
    func renameMac(_ fp: String, _ name: String) {
        guard let i = pairings.firstIndex(where: { $0.fp == fp }) else { return }
        pairings[i].label = macLabel(name)
        if fp == activeFp { syncPush() } // the Mac's push names it with this name (only the Mac on screen gets the settings)
    }

    /// Unpair the active Mac (or `fp`): its token leaves this iPhone and its per-Mac keys are deleted. Then the next Mac
    /// in the list goes on screen; with none left, the pair screen shows.
    func forget(_ why: String? = nil, fp: String? = nil) {
        guard let gone = fp ?? activeFp else { return }
        let next = nextActive(pairings, removed: gone)
        let wasActive = gone == activeFp
        if let p = pairings.first(where: { $0.fp == gone }) { unpush(p) }
        for k in Client.perMacKeys { UserDefaults.standard.removeObject(forKey: macKey(k, gone, legacy: legacyFp)) }
        if wasActive { closeScreen() }
        pairings.removeAll { $0.fp == gone }
        if wasActive {
            activeFp = nil
            if let next { switchMac(next, force: true) } else { finished = []; loadNotify() }
        }
        if let why { error = why }
    }

    func setAddress(_ host: String, _ port: Int?) {
        guard isLANv4(host) || isTailnet(host), let port, (1...65535).contains(port) else { error = String(localized: "Enter a private LAN or Tailscale address and port."); return }
        let lan = isLANv4(host)
        if lan { pairing?.host = host } else { pairing?.ts = host }
        pairing?.port = port; lastFail = nil
        reconnect(via: lan ? .lan : .tailscale) // try the address the user just typed first, no LAN probe
    }

    // MARK: Mux socket

    func connect() {
        guard let p = pairing, ws == nil else { return }
        // Unknown route + a fallback exists: probe /me first (5 s per address) instead of guessing. Guessing LAN on a
        // foreign Wi‑Fi (office) left the socket stuck on "connecting" for the full timeout.
        if route == nil, p.ts != nil {
            guard !probing else { return }
            probing = true
            state = attempt == 0 ? .connecting : .reconnecting
            let mac = p.fp
            Task {
                await self.refreshMe()
                guard self.activeFp == mac else { return } // switched meanwhile: switchMac already reset probing and connected
                self.probing = false
                // No address answered (Tailscale off, Mac asleep): show it now, with the Tailscale button, instead of a
                // socket on a guessed route that stays on "Connecting…" until its timeout. drop() retries with backoff.
                if self.route == nil { self.drop(); return }
                self.connect()
            }
            return
        }
        let host = (route ?? .lan) == .tailscale ? (p.ts ?? p.host) : p.host
        var r = URLRequest(url: URL(string: "wss://\(host):\(p.port)/api/remote.mux")!)
        // A saved route can be stale (another network): a handshake that does not answer in 8 s fails, so drop() probes again.
        r.timeoutInterval = 8
        r.setValue("Bearer \(p.token)", forHTTPHeaderField: "Authorization")
        let t = http(p.fp).webSocketTask(with: r)
        t.maximumMessageSize = 96 << 20 // a 50 MiB file: base64 (~33% more) plus the JSON around it (server.mjs MAX_BODY)
        ws = t; state = attempt == 0 ? .connecting : .reconnecting
        t.resume(); listen(t)
        send(["type": "open", "streamId": "ev", "endpoint": "$events", "payload": ["args": J()]])
        send(["type": "open", "streamId": "ws", "endpoint": "workspace/follow", "payload": ["args": J()]])
        if let s = current { openFollow(s) }
    }

    func reconnect(via r: Route? = nil) { ws?.cancel(with: .goingAway, reason: nil); ws = nil; followId = nil; attempt = 0; route = r; connect() }

    /// On foreground: a socket iOS silently killed in the background is detected by a failed ping.
    func wake() {
        // Back in front: the next try is a fresh one, so the screen shows "Connecting…", not the failures of the background.
        if state != .connected, pairing != nil { attempt = 0; if state == .reconnecting { state = .connecting } }
        guard let t = ws else { return connect() }
        t.sendPing { e in if e != nil { Task { @MainActor in if t === self.ws { self.drop() } } } }
    }

    private func send(_ f: J) {
        guard let t = ws, let d = try? JSONSerialization.data(withJSONObject: f) else { return }
        t.send(.string(String(decoding: d, as: UTF8.self))) { _ in }
    }

    private func listen(_ t: URLSessionWebSocketTask) {
        t.receive { r in
            Task { @MainActor in
                guard t === self.ws else { return }
                switch r {
                case .failure(let e):
                    if self.state != .connected { self.lastFail = "WebSocket \(t.originalRequest?.url?.host ?? ""): \(failText(e))" }
                    self.drop()
                case .success(.string(let s)):
                    if let f = (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? J { self.onFrame(f) }
                    self.listen(t)
                case .success: self.listen(t)
                }
            }
        }
    }

    private func drop() {
        ws?.cancel(with: .goingAway, reason: nil); ws = nil; followId = nil
        guard pairing != nil else { state = .off; return }
        (attempt, state) = afterDrop(live: state == .connected, attempt: attempt)
        if attempt >= 2 { maybeAutoTailscale() } // one blip isn't an outage; two failed sockets off Wi‑Fi are
        let delay = Double(min(30, 1 << min(attempt, 5))), mac = activeFp
        Task {
            try? await Task.sleep(for: .seconds(delay))
            guard self.ws == nil, self.activeFp == mac, let p = self.pairing else { return } // a Mac switch connects on its own
            // Bonjour fallback: same pinned certificate seen at a new address (DHCP change) → follow it. Pinning keeps this safe.
            if let f = self.found[p.fp], f.host != p.host || f.port != p.port { self.pairing?.host = f.host; self.pairing?.port = f.port }
            await self.refreshMe() // a 401 here means revoked/expired → unpairs instead of looping
            guard self.activeFp == mac else { return }
            self.connect()
        }
    }

    var tailscaleInstalled: Bool { UIApplication.shared.canOpenURL(URL(string: "tailscale://")!) } // canOpen only; never opened
    /// Runs the Tether Tailscale Shortcut (connects, comes back); App Store when Tailscale itself is missing.
    func openTailscale() {
        tsTried = true
        UIApplication.shared.open(tailscaleInstalled ? tailscaleShortcutURL() : tailscaleStoreURL)
    }
    /// tether://tailscale/<result>[?errorMessage=…] from the Shortcut. ok: tunnel is up, go straight to the tailnet address.
    func tailscaleReturned(_ u: URL) {
        switch u.lastPathComponent {
        case "ok":
            tsReady = true; tsError = nil
            if pairing?.ts != nil { reconnect(via: onWiFi ? nil : .tailscale) }
        case "error":
            tsReady = false
            // Any app can open this URL: show the text only, without control characters and not longer than 200.
            let m = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "errorMessage" }?.value
            tsError = m.map { String(String.UnicodeScalarView($0.unicodeScalars.filter { !CharacterSet.controlCharacters.contains($0) })).trimmingCharacters(in: .whitespaces) }
                .flatMap { $0.isEmpty ? nil : String($0.prefix(200)) } ?? String(localized: "Shortcuts gave no reason.")
            error = String(localized: "The Tether Tailscale shortcut didn't run. See Settings › Tailscale.")
        default: break
        }
    }
    private func maybeAutoTailscale() {
        guard UIApplication.shared.applicationState == .active,
              shouldAutoTailscale(onWiFi: onWiFi, hasTailnet: pairing?.ts != nil, auto: tsAuto, ready: tsReady, tried: tsTried) else { return }
        openTailscale()
    }

    /// Keep the address that answered last for this Mac: the next launch tries it first and probes only if it fails.
    private func rememberRoute(_ rt: Route) {
        guard route != rt else { return }
        route = rt
        guard let fp = activeFp else { return }
        UserDefaults.standard.set(Client.routeValue(rt), forKey: macKey("route", fp, legacy: legacyFp))
    }

    /// `/me` over every address at once: the first answer wins and becomes the route. A probe, not a fallback request:
    /// the addresses do not wait for each other (LAN 5 s, then Tailscale 10 s kept the phone on "Connecting…" ~15 s).
    private func raceMe() async -> J? {
        guard let p = pairing else { return nil }
        let all = addrs(p.host, p.ts), s = http(p.fp)
        let win: (Int, Data)? = await withTaskGroup(of: (Int, Data)?.self) { group in
            for (i, (host, _)) in all.enumerated() {
                group.addTask {
                    guard let u = URL(string: "https://\(host):\(p.port)/me") else { return nil }
                    var r = URLRequest(url: u); r.timeoutInterval = 5
                    r.setValue("Bearer \(p.token)", forHTTPHeaderField: "Authorization")
                    guard let (d, _) = try? await s.data(for: r) else { return nil }
                    return (i, d)
                }
            }
            for await v in group { if let v { group.cancelAll(); return v } }
            return nil
        }
        guard let (i, d) = win else { return nil }
        rememberRoute(all[i].1)
        return try? JSONSerialization.jsonObject(with: d) as? J
    }

    func refreshMe() async {
        let mac = activeFp
        // A first connect with two addresses races them; every other call keeps the 5 s fallback order.
        let me: J? = probing ? await raceMe() : (try? await call("/me", nil) as? J)
        guard activeFp == mac else { return } // another Mac is on screen now
        guard let me else { upstream = ""; return } // Mac itself unreachable: don't blame DSH
        upstream = me["upstream"] as? String ?? ""
        if let e = me["expiresAt"] as? String { pairing?.expiresAt = e }
        if let t = me["tailscale"] as? String, isTailnet(t), t != pairing?.ts { pairing?.ts = t } // learned without re-pairing
        if let m = (me["mac"] as? String).flatMap(macLabel), m != pairing?.mac { pairing?.mac = m } // a gateway that reports its name
        plus = Set(me["plus"] as? [String] ?? []); plusKnown = true
        // The Task board's switch: read only (the phone cannot change it); the menu hides the board when it is off.
        if plus.contains("board") { boardOn = (try? await plusCall("board"))?["on"] as? Bool }
        if macLang != me["lang"] as? String { macLang = me["lang"] as? String }
        // Each /me (each connection) asks iOS for the token again and sends this Mac the settings: a failed first try, or a
        // Mac that lost the token (APNs said 410), heals on the next connection.
        let push = me["push"] as? Bool == true
        if push != macPush { macPush = push } // only a change is written: each write redraws the views
        registerPush(); syncPush()
        if plus.contains("grants") { await loadGrants() }
    }

    private func onFrame(_ f: J) {
        let id = f["streamId"] as? String
        switch f["type"] as? String {
        case "item":
            guard let v = f["value"] as? J else { return }
            if id == "ev" { onEvent(v) } else if id == "ws" { onWorkspace(v) } else if id == followId { onFollow(v) }
        case "error":
            let m = (f["error"] as? J)?["message"] as? String
            if m == "DSH host unavailable" { upstream = "disconnected" } else { error = m } // banner covers it; no blocking alert
            // A failed follow must not leave followId set, or follow() thinks the conversation is live and never reopens it.
            if id == followId, let s = current {
                followId = nil; loadingChat = false
                Task { try? await Task.sleep(for: .seconds(3)); if self.current == s, self.followId == nil, self.ws != nil { self.openFollow(s) } }
            }
        case "end": if id == followId { followId = nil; loadingChat = false }
        default: break
        }
    }

    private func onEvent(_ v: J) {
        switch v["type"] as? String {
        case "ready":
            state = .connected; attempt = 0; prompts = []; tsTried = false // the gateway re-sends everything still pending right after ready
            Task { await refreshMe(); try? await loadSessions(); try? await loadCatalog() }
        case "waterfall":
            guard let id = v["eventId"] as? String, let ev = v["event"] as? String, !prompts.contains(where: { $0.id == id }) else { return }
            let req = v["request"] as? J ?? [:]
            prompts.append(Prompt(id: id, event: ev, agentId: v["agentId"] as? String, request: req))
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
            let sid = v["agentId"] as? String
            if ev == "approval/request" { notify(String(localized: "Approval needed"), req["toolName"] as? String ?? "", session: sid) }
            else { notify(String(localized: "DSH has a question"), Question.parse(req).first?.question ?? "", session: sid) }
        case "cancel": prompts.removeAll { $0.id == v["eventId"] as? String }
        case "emit":
            if let e = v["event"] as? String, ["api-session/added", "api-session/removed", "api-session/status", "api-session/activity", "agent-preset/selected"].contains(e) {
                listLoads.run() // a burst of events (each turn sends several) loads the list at most twice
            }
            if v["event"] as? String == "api-session/error" { sessionError(v["args"] as? [Any] ?? []) }
            // Green dots changed on the Mac (a turn ended, or a chat was read on the Mac or another phone).
            if v["event"] as? String == "composer-plus/unread", let ids = (v["args"] as? [Any])?.first as? [String] { applyUnread(ids) }
            if v["event"] as? String == "goal/activation-changed" { Task { await loadGoal() } }
            // Desktop edited slash commands / permission presets: refresh so the phone's pickers don't go stale.
            if v["event"] as? String == "commands/change" { Task { await loadCommands() } }
            if v["event"] as? String == "permission-presets/catalog-changed" { Task { await loadPresets() } }
        default: break
        }
    }

    /// DSH's live failures with no turn position (agent crash, provider/activation error): args = [sessionId, message].
    func sessionError(_ args: [Any]) {
        guard args.count >= 2, let sid = args[0] as? String, let m = args[1] as? String, !m.isEmpty else { return }
        if sid == current {
            if transcript.last?.kind != .error || transcript.last?.text != m { transcript.append(Line(kind: .error, text: m)) }
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        }
        // Also for the open chat: its failed turn gives no Turn finished alert (one failure, one alert, as the Mac's push).
        // A Damon subagent's failure is Damon's news (the gateway's rule): no alert of its own with Notifications only from Damon.
        let damonSubagent = notifyDamonOnly && botId != nil && sid != botId && damonAllows(sid)
        if !damonSubagent { notify(String(localized: "DSH error"), m, session: sid) }
    }

    func onWorkspace(_ v: J) {
        let base = v["type"] as? String == "baseline" ? v["value"] as? J : nil
        let f = base ?? v
        switch v["type"] as? String {
        case "baseline": workspaces = (base?["items"] as? [J] ?? []).compactMap(Workspace.init)
        case "upsert":
            guard let w = Workspace(v["workspace"] as? J) else { break }
            if let i = workspaces.firstIndex(where: { $0.id == w.id }) { workspaces[i] = w } else { workspaces.insert(w, at: 0) }
        case "remove": workspaces.removeAll { $0.id == v["workspaceId"] as? String }
        case "order":
            let ids = v["workspaceIds"] as? [String] ?? []
            workspaces.sort { (ids.firstIndex(of: $0.id) ?? .max) < (ids.firstIndex(of: $1.id) ?? .max) }
        default: break
        }
        if let a = f["archivedSessionIds"] as? [String] {
            archived = a
            if !finished.isDisjoint(with: a) { finished.subtract(a) } // DSH shows no dot on an archived chat
        }
        if let p = f["pinnedSessionIds"] as? [String] { pinned = p }
    }

    // MARK: Conversation stream

    /// Show a session's conversation from any tab, on the Sessions stack (a notification, a link, an approval).
    func open(_ sid: String) {
        finished.remove(sid); markRead(sid); follow(sid); path = [sid]; tab = .sessions
        // The Mac ends a grant after its time limit: read them again, so an ended grant leaves the Revoke row.
        if plus.contains("grants") { Task { await loadGrants() } }
    }

    /// Tells the Mac that this chat is read, so its dot goes on the other devices too. An older Mac without the route: no call.
    private func markRead(_ sid: String) {
        guard plus.contains("unread") else { return }
        Task { _ = try? await plusCall("unread", body: ["sessionIds": [sid]]) }
    }
    /// The chat you look at now. `current` stays set after Back (its stream stays open), so it counts only while the
    /// conversation is on screen.
    private var onScreen: String? { path.isEmpty ? nil : current }
    /// The Mac's dots replace this iPhone's. The chat on screen is read: the Mac hears it at once.
    private func applyUnread(_ host: [String]) {
        let dots = shownUnread(host: host, sessions: sessions, archived: Set(archived), open: onScreen)
        if dots != finished { finished = dots }
        if let s = onScreen, host.contains(s) { markRead(s) }
    }

    func follow(_ sid: String) {
        if sid == current, followId != nil { return } // re-opening the live session keeps its stream and transcript
        if let old = followId { send(["type": "cancel", "streamId": old]) }
        current = sid; transcript = []; clearLive(); usage = nil; contextWindow = nil; model = nil; goal = nil; inbox = [:]; liveTodos = nil
        hasOlder = false; oldestSeq = nil; throughSeq = nil; events = []; continueSeq = nil; rollbackOn = false; prediction = nil; redoOffer = nil
        branch = nil; branchFacts = nil; newBranch = false; optionsFrom = nil; movedAt = nil; sideParent = nil
        running = currentSess?.running ?? false
        loadingChat = true
        openFollow(sid)
        memoryChatOff = nil
        Task { await loadCommands(); await loadGoal(); await loadRollback(sid); await loadBranch(sid); await loadMemoryChat(sid); await loadSide(sid) }
    }

    // MARK: Branch per chat (Composer Plus `worktreeChats`)

    /// The open chat's git branch, its change count and push state; nil outside a repository or on an older Mac.
    @Published var branch: BranchState?
    /// "New branch" is on for the next message of the open chat: the Mac names a branch from it, makes a worktree and
    /// starts a new chat there with the message.
    @Published var newBranch = false
    /// One branch start at a time (the send button and a second tap both check it).
    @Published private(set) var branching = false
    func loadBranch(_ sid: String) async {
        // Only the first read after the phone made the chat (a failed read does not choose later, when it has messages).
        let made = fresh == sid
        if made { fresh = nil }
        guard plus.contains("worktrees"), let o = try? await plusCall("worktrees", query: ["sessionId": sid]), current == sid else { return }
        branch = BranchState(o)
        branchFacts = o
        // A chat made on this phone starts on "New branch", as on the Mac; the `+` menu switches it off.
        if made { newBranch = currentSess?.parent == nil && Self.startsOnNewBranch(o) }
    }
    /// The Mac's last answer for the open chat (`GET /plus/worktrees`); nil until it came.
    @Published private(set) var branchFacts: J?
    /// Why the `+` menu's New branch is off for the open chat, or nil when the Mac can make a branch here.
    var branchUnavailable: String? { Self.branchUnavailable(branchFacts) }
    static func branchUnavailable(_ o: J?) -> String? {
        guard let o else { return String(localized: "Checking the chat's folder…") }
        if o["repo"] as? Bool != true { return String(localized: "This chat's folder is not a git repository.") }
        if o["hasCommit"] as? Bool == false { return String(localized: "Make the first commit, then start a branch.") }
        if !(o["root"] is String) || o["worktree"] as? Bool == true { return String(localized: "Start new branches from the repository's main folder.") }
        return nil
    }
    /// The chat that this phone just made: its first branch read chooses the default.
    private var fresh: String?
    /// "New branch" by default only where the Mac can make one: the main folder of a repository with a commit (not a
    /// worktree folder or a submodule).
    static func startsOnNewBranch(_ o: J) -> Bool {
        BranchState(o) != nil && o["root"] is String && o["worktree"] as? Bool != true && o["hasCommit"] as? Bool != false
    }
    /// Sends `text`, `images` and `files` as the first message of a new chat on a new branch; the phone opens that chat.
    /// `plan`: the new chat starts in plan mode (the Mac also does this when this chat is in plan mode).
    func startOnBranch(_ text: String, images: [Data] = [], files: [Attachment] = [], plan: Bool = false) async throws {
        // A throw (not a return) so the composer puts the text back.
        guard !branching else { throw Fail(String(localized: "A branch is already being created for this chat.")) }
        guard let sid = current else { throw Fail(String(localized: "Could not start the chat on a new branch.")) }
        branching = true
        defer { branching = false; sendStatus = nil }
        // The files go to this chat first (as for a normal message); the Mac gives them to the new chat.
        var receipts: [String] = []
        for f in files {
            sendStatus = String(localized: "Uploading \(f.name)…")
            let v = try await rpc("fileUploads/upload", ["agentId": sid, "request": ["data": f.data.base64EncodedString(), "name": f.name]]) as? J
            guard let r = v?["receiptId"] as? String else { throw Fail(String(localized: "Upload failed: \(f.name)")) }
            receipts.append(r)
        }
        sendStatus = String(localized: "Creating branch…")
        var body: J = ["action": "start", "sessionId": sid, "text": text]
        if plan { body["plan"] = true }
        let parts = Self.promptContent("", images: images, receipts: receipts)
        if !parts.isEmpty { body["attachments"] = parts }
        // Longer than the Mac's own steps (name 10 s, `worktree add` up to 120 s, the copy): a phone timeout must not
        // put the text back while the Mac still starts the chat (a resend would make a second branch).
        let o = try await plusCall("worktrees", body: body, wait: 240)
        newBranch = false
        try await loadSessions()
        if let n = o["sessionId"] as? String { open(n) }
    }

    private func openFollow(_ sid: String) {
        let id = "f-" + UUID().uuidString; followId = id
        send(["type": "open", "streamId": id, "endpoint": "session/follow",
              "payload": ["args": ["request": ["address": ["kind": "session", "sessionId": sid], "assistantStream": true]]]])
    }

    private func onFollow(_ v: J) {
        switch v["type"] as? String {
        case "snapshot":
            let events = (v["records"] as? [J] ?? []).compactMap { $0["event"] as? J }
            replaySnapshot(events)
            hasOlder = v["hasMore"] as? Bool == true && oldestSeq != nil
        case "event": if let e = v["event"] as? J { apply(e) }
        case "assistant-stream": streamFrame(v["frame"] as? J ?? [:])
        default: break
        }
    }

    /// One frame of the reply that streams now. The text goes to `live`: a token does not redraw the views of `Client`.
    func streamFrame(_ fr: J) {
        switch fr["type"] as? String {
        case "start": clearLive(); if !running { running = true }
        case "chunk":
            let c = fr["chunk"] as? J ?? [:]
            switch c["type"] as? String {
            case "text-delta": if let t = c["text"] as? String, !t.isEmpty { live.streaming += t; if !answering { answering = true } }
            case "reasoning-delta": if let t = c["text"] as? String, !t.isEmpty { live.reasoning += t }
            case "usage": if let u = c["usage"] as? J { usage = u }
            default: break
            }
        case "end": clearLive()
        default: break
        }
    }

    /// History replay: rebuilds lines and live state but never re-fires per-turn side effects (notification, haptic, goal reload).
    func replaySnapshot(_ events: [J]) {
        self.events = events; loadingChat = false
        rebuild()
        oldestSeq = events.first?["seq"] as? Int; throughSeq = events.last?["seq"] as? Int
    }
    /// The rows again from `events`, without the rows a rollback took out. Live state comes from the replay too.
    private func rebuild() {
        transcript = []; clearLive(); inbox = [:]; liveTodos = nil; turnStartedAt = nil
        replaying = true; withoutRolledBack(events).forEach(draw); replaying = false
        // A rollback can hide a turn's end but not its start: the newest turn event of the whole log decides, as in continueAfter.
        if let last = events.last(where: { ["turn/start", "turn/end"].contains($0["type"] as? String) }) {
            running = last["type"] as? String == "turn/start"
            turnStartedAt = running ? (last["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } : nil
        }
        continueSeq = continueAfter(events)
        loadPrediction() // opening a chat whose last turn finished shows its guess too
    }

    /// A live event: kept for a later rebuild. A rollback marker hides earlier rows, so the chat is drawn again.
    func apply(_ e: J) {
        events.append(e)
        if rollbackSpan(e) != nil {
            let keep = (running, model, usage, goal, contextWindow); rebuild(); (running, model, usage, goal, contextWindow) = keep
            // A rollback from the Mac or another phone: ask the Mac for its Redo offer.
            if let sid = current, !replaying { Task { await loadRollback(sid) } }
            return
        }
        draw(e)
        if ["turn/start", "turn/end"].contains(e["type"] as? String) {
            continueSeq = continueAfter(events)
            if prediction != nil && predictAfter(events) != prediction?.seq { prediction = nil } // a new turn: the old guess goes
            loadPrediction()
            // The turn may have changed files or committed: read the branch state again (live events only).
            if e["type"] as? String == "turn/end", !replaying, let sid = current { Task { await loadBranch(sid) } }
        }
    }

    private func draw(_ e: J) {
        let d = e["data"] as? J ?? [:]
        arrived(e["type"] as? String == "user/message" ? [d] : e["type"] as? String == "agent/inbox/spliced" ? d["inserted"] as? [J] ?? [] : [])
        switch e["type"] as? String {
        case "user/message":
            // DSH also logs runtime-context / skill-catalog injections as user messages; show only what the user typed.
            let kind = (d["source"] as? J)?["kind"] as? String
            if kind == nil || kind == "user" { transcript.append(Line(kind: .user, text: contentText(d["content"], imageMarker: false), images: imageIds(d["content"]), seq: e["seq"] as? Int)) }
        case "request/header":
            if let m = modelLabel((d["header"] as? J)?["config"] as? J) { model = m }
        case "request/context":
            if model == nil, let m = d["model"] as? String { model = m }
            if let w = (d["contextWindow"] as? NSNumber)?.doubleValue { contextWindow = w }
        case "assistant/message":
            let content = (d["message"] as? J)?["content"]
            let r = (content as? [J] ?? []).filter { $0["type"] as? String == "reasoning" }.compactMap { $0["text"] as? String }.joined(separator: "\n")
            if !r.isEmpty { transcript.append(Line(kind: .reasoning, text: r)) }
            let t = contentText(dropRepeatedText(content))
            // `joined` stays on every text block: the Host's reply-image route counts the images of textBlocks(content).
            if !t.isEmpty { transcript.append(Line(kind: .assistant, text: t, seq: e["seq"] as? Int, time: (e["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }, joined: queueEditText(content), interrupted: d["interrupted"] as? Bool == true)) }
            if let u = d["usage"] as? J { usage = u }
        case "command/run": transcript.append(Line(kind: .command, text: "/\(d["name"] as? String ?? "") \(d["args"] as? String ?? "")".trimmingCharacters(in: .whitespaces)))
        case "command/done": if let t = d["text"] as? String, !t.isEmpty { transcript.append(Line(kind: d["kind"] as? String == "error" ? .error : .result, text: t)) }
        case "tool/call":
            let name = d["name"] as? String ?? "tool"
            transcript.append(Line(kind: .tool, text: toolSummary(name, d["arguments"]), callId: d["callId"] as? String, args: compactJSON(d["arguments"], limit: 4000), tool: name))
        case "tool/result":
            let m = d["message"] as? J
            let bad = m?["isError"] as? Bool == true || d["error"] != nil
            let out = String(contentText(m?["content"]).prefix(600))
            if let cid = (m?["toolCallId"] ?? (m?["source"] as? J)?["callId"]) as? String, let i = transcript.lastIndex(where: { $0.callId == cid }) {
                transcript[i].output = out; transcript[i].failed = bad
            } else { transcript.append(Line(kind: bad ? .error : .result, text: out)) }
        case "turn/start":
            running = true
            turnStartedAt = (e["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
        case "agent/inbox/spliced": applySplice(&inbox, d)
        case "todo/write": liveTodos = parseTodos(d["todos"]) ?? []
        case "turn/end":
            let reason = d["reason"] as? J
            // The seq and time: a failed turn is a Damon card with its own read mark (client.js turn-error card).
            if let m = (reason?["error"] as? J)?["message"] as? String {
                transcript.append(Line(kind: .error, text: m, seq: e["seq"] as? Int, time: (e["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }))
            }
            transcript.append(turnLine(reason: reason?["kind"] as? String, start: turnStartedAt,
                                       end: (e["time"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }))
            if running, !replaying {
                let kind = reason?["kind"] as? String
                // Damon's chat reads the turn from its log (`events`) with the Mac's damonPushWords (damonWords): a `[quiet]`
                // turn gives no alert, not even its first part, and no buzz (2026-11-24). Other chats keep the drawn reply
                // (lastReply). A failed turn: only the DSH error alert and its buzz (sessionError), one alert per failure.
                // ponytail: the buzz stays for a turn whose alert another rule (Damon only, the hours) drops.
                let bot = current != nil && current == botId
                let words: String? = bot ? damonWords(events, reason: kind) : kind == "error" ? nil : { let r = lastReply(transcript); return quietTurn(reply: r, reason: kind) ? nil : quietReply(r) ? "" : r }()
                // An empty text (a turn that only said [quiet] and stopped) says nothing: no alert, no buzz.
                if let words, !words.isEmpty {
                    notify(String(localized: "Turn finished"), words, session: current, reminder: bot && reminderTurn(events))
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                }
            }
            running = false
            turnStartedAt = nil
            if goal != nil, !replaying { Task { await loadGoal() } } // rounds / phase move per turn
        default: break
        }
    }

    /// DSH desktop's history page shape: up to 500 messages, at least 2 whole turns.
    static func pageRequest(_ sid: String, through: Int, before: Int) -> J {
        ["request": ["address": ["kind": "session", "sessionId": sid], "throughSeq": through, "beforeSeq": before,
                     "maxMessages": 500, "turnWindow": ["minMessages": 50, "minTurns": 2]]]
    }

    func loadOlder() async throws {
        guard let sid = current, let before = oldestSeq, let through = throughSeq else { return }
        let v = try await rpc("session/page", Self.pageRequest(sid, through: through, before: before)) as? J
        guard current == sid, oldestSeq == before else { return } // session switched or snapshot replaced meanwhile
        prependHistory((v?["records"] as? [J] ?? []).compactMap { $0["event"] as? J })
        hasOlder = v?["hasMore"] as? Bool == true
    }

    /// Old events build lines only; live state (running, model, usage, todos, inbox, goal) stays as the snapshot left it.
    func prependHistory(_ older: [J]) {
        guard !older.isEmpty else { return }
        let keep = (running, model, usage, liveTodos, inbox, goal, contextWindow, turnStartedAt)
        events = older + events
        rebuild()
        running = keep.0; model = keep.1; usage = keep.2; liveTodos = keep.3; inbox = keep.4; goal = keep.5
        contextWindow = keep.6; turnStartedAt = keep.7
        oldestSeq = older.first?["seq"] as? Int ?? oldestSeq
    }

    // MARK: Actions (wire shapes from the DSH host types)

    func loadSessions() async throws {
        // Asked next to the list, not before it (one more round trip on a slow tunnel). Awaited before the list is set, so
        // the list filter never shows the Assistant chat for one frame. A throw below cancels it (async let scope).
        async let assistantStatus: Void = loadAssistantStatus()
        // Remote session/list returns every visible session with no cursor (e2e asserts this).
        // A reply that arrives after a Mac switch throws CancellationError in call(): it never reaches this list.
        let v = try await rpc("session/list", ["_request": J()]) as? J
        let fresh = (v?["items"] as? [J] ?? []).compactMap(Sess.init)
        // Branch badges: best-effort (an older Mac has no route; then no badges). Asked now, read after the dots.
        let wantBranches = plus.contains("branches")
        async let branchReply: J? = wantBranches ? plusCall("branches") : nil
        // Green dots: only the Mac's list (a chat read on the Mac or another phone loses its dot here too), so the Sessions
        // count is the Mac's count. No route on the Mac: no dots (listDots).
        var host: [String]?
        if plus.contains("unread") {
            do { host = try await plusCall("unread")["unread"] as? [String] }
            catch is CancellationError { throw CancellationError() } // another Mac is on screen now
            catch {} // the Mac could not answer: the last list stays
        }
        let dots = listDots(host: host, route: plusKnown ? plus.contains("unread") : nil, kept: finished, sessions: fresh, archived: Set(archived), open: onScreen)
        if dots != finished { finished = dots }
        if let host, let s = onScreen, host.contains(s) { markRead(s) }
        // Only a change is written (each write redraws every view of Client); the list itself is new each time.
        if wantBranches {
            do { if let o = try await branchReply { let b = sessionBranches(o); if b != branches { branches = b } } }
            catch is CancellationError { throw CancellationError() } catch {}
        } else if !branches.isEmpty { branches = [:] }
        await assistantStatus
        sessions = fresh
        if !sessionsLoaded { sessionsLoaded = true }
        boardSent()
        // session/list carries projections.values.userQuestions ({active, settled}, verified live by gateway/e2e.mjs).
        let asks = prompts.filter { $0.event != "userQuestions/answer" }, waiting = Set(asks.compactMap(\.agentId))
        let next = asks + fresh.flatMap(\.questions).filter { !waiting.contains($0.agentId ?? "") }
        if next.map(\.id) != prompts.map(\.id) { prompts = next }
        if let s = currentSess, s.running != running, !answering { running = s.running }
    }

    /// DSH refuses a session/create with both: a workspace gives its own folder (and adds the chat to that project).
    static func createRequest(cwd: String?, workspaceId: String?) -> J {
        if let workspaceId { return ["workspaceId": workspaceId] }
        if let cwd, !cwd.isEmpty { return ["cwd": cwd] }
        return J()
    }

    @discardableResult func create(cwd: String?, workspaceId: String? = nil) async throws -> String? {
        let v = try await rpc("session/create", ["request": Self.createRequest(cwd: cwd, workspaceId: workspaceId)]) as? J
        try await loadSessions()
        guard let id = v?["sessionId"] as? String else { return nil }
        fresh = id; open(id)
        return id
    }

    // MARK: Task board new task (Composer Plus `taskBoard`)

    /// The new chat that the board's + opened; the board opens again when its first message went (`boardBack`).
    @Published private(set) var boardTask: String?
    /// The board's sheet opens again (the chat view shows it): set when the new task's first message went.
    @Published var boardBack = false
    /// One new task at a time (a second tap while one opens does nothing).
    @Published private(set) var boardOpening = false
    /// New task: a new chat in `project` (a workspace id; nil or "all": the Mac's default, as Quick chat), recorded on the
    /// Mac's board. The chat opens; the board comes back after its first message (`boardSent`). A failure: its reason.
    func boardNewTask(project: String?) async throws {
        guard !boardOpening else { return }
        boardOpening = true
        defer { boardOpening = false }
        let id: String?
        if let project, project != "all" { id = try await create(cwd: nil, workspaceId: project) }
        else {
            let o = plus.contains("new-session-workspace") ? try? await plusCall("new-session-workspace", body: [:]) : nil
            id = try await create(cwd: nil, workspaceId: Self.defaultWorkspaceId(o))
        }
        guard let id else { throw Fail(String(localized: "The new chat did not open.")) }
        boardTask = id
        _ = try await plusCall("board-chats", body: ["sessionId": id])
    }
    /// The chat list changed: when the new task's chat is not blank any more, its first message went and the board opens.
    func boardSent() {
        guard let t = boardTask, let s = sessions.first(where: { $0.id == t }), !s.blank else { return }
        boardTask = nil; boardBack = true
    }

    /// The workspace of a Mac answer to `/plus/new-session-workspace`; nil (DSH picks) for anything else.
    static func defaultWorkspaceId(_ o: J?) -> String? {
        guard let id = o?["workspaceId"] as? String, !id.isEmpty else { return nil }
        return id
    }

    // MARK: Assistant (Composer Plus `assistant`)

    /// One open at a time (a second tap while one opens does nothing).
    @Published private(set) var assistantOpening = false
    /// The assistant chat: the one that the Assistant tab opened last (its empty chat screen says what the assistant
    /// does), and, when the Mac has `assistant-status`, the Mac's answer read with each list (nil while Assistant is off
    /// there). Assistant apart from chats and Assistant messages only use it.
    @Published private(set) var assistantId: String?
    /// Assistant: the Mac's one assistant chat (`GET /plus/assistant`; the Mac makes it when it has none), opened here.
    func openAssistant() async throws {
        guard !assistantOpening else { return }
        assistantOpening = true
        defer { assistantOpening = false }
        let o: J
        do { o = try await plusCall("assistant") } catch let f as Fail { throw Fail(Self.assistantError(f)) }
        guard let id = o["sessionId"] as? String, !id.isEmpty else { throw Fail(String(localized: "The assistant chat did not open.")) }
        if !sessions.contains(where: { $0.id == id }) { try? await loadSessions() }
        assistantId = id
        // The user went to another tab while the Mac answered: the chat does not open over that tab.
        guard tab == .assistant else { return }
        open(id)
    }
    /// The middle tab is Damon only when the Mac on screen has the Assistant route; with it off (or an older
    /// Composer Plus) the tab is Quick chat instead. Unknown (no /me yet, or offline) keeps Damon: no flicker on open.
    var assistantTab: Bool { Self.assistantTabAvailable(plusKnown: plusKnown, plus: plus) }
    nonisolated static func assistantTabAvailable(plusKnown: Bool, plus: Set<String>) -> Bool { !plusKnown || plus.contains("assistant") }
    /// True for the empty screen of the assistant chat (its first open): it shows the assistant's welcome, not the
    /// coding starters. The phone's own Mac must still have the Assistant (an off switch removes its route).
    var showsAssistantWelcome: Bool { Self.assistantWelcome(current: current, assistant: assistantId, plus: plus) }
    static func assistantWelcome(current: String?, assistant: String?, plus: Set<String>) -> Bool {
        current != nil && current == assistant && plus.contains("assistant")
    }
    /// Assistant apart from chats / Assistant messages only: this iPhone's own switches (on by default). They act only on a
    /// Mac with `assistant-status` (Settings shows them only then); an older Mac keeps the usual list and chat.
    var botId: String? { plus.contains("assistant-status") ? assistantId : nil }
    @Published var assistantApart = UserDefaults.standard.object(forKey: "assistantApart") as? Bool ?? true { didSet { UserDefaults.standard.set(assistantApart, forKey: "assistantApart") } }
    @Published var assistantMessagesOnly = UserDefaults.standard.object(forKey: "assistantMessagesOnly") as? Bool ?? true { didSet { UserDefaults.standard.set(assistantMessagesOnly, forKey: "assistantMessagesOnly") } }
    func setAssistantIdForTest(_ id: String?) { assistantId = id }
    /// The streaming reply that the chat's live row shows: none while Damon's reply can still become only `[quiet]`
    /// (quietStart) in the Damon chat with Assistant messages only on, as botLines hides it after.
    func liveReply(_ streaming: String) -> String {
        assistantMessagesOnly && current != nil && current == botId && quietStart(streaming) ? "" : streaming
    }
    /// An older Mac (no `assistant-status`) keeps the id that the Assistant tab set (its welcome screen needs it).
    func loadAssistantStatus() async {
        guard plus.contains("assistant-status") else { return }
        if let o = try? await plusCall("assistant-status") { assistantId = Self.assistantStatusId(o) }
    }
    /// Damon's status panel: the web panel's own read (`GET /plus/assistant-todos?sessionId=`), with the Mac's Composer Plus
    /// language for the tasks' result lines (the Mac translates them). `fresh`: the chat list now (pull to refresh). Read
    /// only: the phone never removes an item or asks for a summary. Nil from a Mac without the route.
    func loadStatus(_ sid: String, fresh: Bool = false) async throws -> StatusView? {
        guard plus.contains("assistant-todos") else { return nil }
        var q = ["sessionId": sid]
        if fresh { q["refresh"] = "1" }
        if let l = macLang { q["lang"] = l }
        return statusView(try await plusCall("assistant-todos", query: q), now: Date())
    }
    /// One project's git branch and last commits (`&project=`, read-only git on the Mac).
    func loadStatusProject(_ sid: String, _ project: String) async throws -> (branch: String?, commits: [(hash: String, at: Date?, subject: String)]) {
        guard plus.contains("assistant-todos") else { return (nil, []) }
        let o = try await plusCall("assistant-todos", query: ["sessionId": sid, "project": project])
        let commits = (o["commits"] as? [J] ?? []).compactMap { c in (c["hash"] as? String).map { ($0, (c["at"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }, c["subject"] as? String ?? "") } }
        return (o["branch"] as? String, commits)
    }
    /// The chat id of a Mac answer to `/plus/assistant-status`; nil for null, empty or anything else.
    static func assistantStatusId(_ o: J) -> String? {
        guard let id = o["sessionId"] as? String, !id.isEmpty else { return nil }
        return id
    }
    /// The words for a failed Assistant tap: the Mac has the feature off (no route: 404; off: 409), else the Mac's reason.
    static func assistantError(_ f: Fail) -> String {
        f.status == 404 || f.status == 409 ? String(localized: "Switch on Assistant in Settings → Composer Plus on your Mac.") : (f.errorDescription ?? "")
    }

    /// Quick chat: the Mac's default workspace (Composer Plus → Default workspace for New session). Switched off, an older
    /// Mac or any failure: DSH's own default folder, as before.
    func createQuick() async throws {
        let o = plus.contains("new-session-workspace") ? try? await plusCall("new-session-workspace", body: [:]) : nil
        try await create(cwd: nil, workspaceId: Self.defaultWorkspaceId(o))
    }

    func fork(_ id: String) async throws {
        let v = try await rpc("session/fork", ["request": ["sessionId": id]]) as? J
        try await loadSessions()
        if let n = v?["sessionId"] as? String { open(n) }
    }

    // Pinned/archived lists come back through the workspace/follow stream.
    func togglePin(_ id: String) async throws {
        _ = try await rpc(pinned.contains(id) ? "workspace/unpinSession" : "workspace/pinSession", ["request": ["sessionId": id]])
    }

    func toggleArchive(_ id: String) async throws {
        if archived.contains(id) { _ = try await rpc("workspace/unarchiveSession", ["request": ["sessionId": id]]) }
        else { _ = try await rpc("workspace/archiveSession", ["request": ["sessionId": id, "stopActivity": true]]) }
    }

    func loadCommands() async {
        guard let sid = current, let v = try? await rpc("commands/list", ["agentId": sid]) else { return }
        guard current == sid else { return } // session switched while loading; don't show the old session's commands
        commands = ((v as? [J]) ?? ((v as? J)?["commands"] as? [J]) ?? []).compactMap { c in
            (c["name"] as? String).map { Cmd(name: $0, desc: c["description"] as? String ?? "", hint: (c["input"] as? J)?["hint"] as? String) }
        }
    }

    /// Runs a slash command like desktop DSH; its run/done events land in the transcript via the follow stream.
    func execute(_ line: String) async throws {
        guard let sid = current else { return }
        let v = try await rpc("commands/execute", ["agentId": sid, "line": line, "submittedAttachments": [J]()]) as? J
        guard let r = v?["result"] as? J else { throw Fail(String(localized: "Unknown command")) }
        if r["kind"] as? String == "error" { throw Fail(r["text"] as? String ?? String(localized: "Command failed")) }
    }

    func rename(_ id: String, _ title: String) async throws {
        guard let t = cleanTitle(title) else { return }
        _ = try await rpc("session/rename", ["request": ["sessionId": id, "title": t]]); try await loadSessions()
    }

    func search(_ q: String) async throws -> [Hit] {
        let v = try await rpc("session/search", ["request": ["query": q]]) as? J
        return (v?["items"] as? [J] ?? []).compactMap { i in (i["sessionId"] as? String).map { Hit(session: $0, snippet: i["snippet"] as? String ?? "") } }
    }

    /// mode "queue" starts a turn or waits behind the running one (desktop's default busy-Enter, shown in its QueueDock);
    /// "steer" injects into the running turn. Composer sends always queue; the queue dock's "Send now" steers.
    func prompt(_ text: String, images: [Data], files: [Attachment] = [], steer: Bool = false) async throws {
        guard let sid = current else { return }
        // The message shows at once with "Sending…" until the Mac's copy arrives; a failed send takes it away again.
        let rid = UUID().uuidString
        outgoing.append(Outgoing(id: rid, session: sid, text: text, attachments: images.count + files.count))
        defer { sendStatus = nil }
        do { try await deliver(rid, sid, text, images: images, files: files, steer: steer) }
        catch { outgoing.removeAll { $0.id == rid }; throw error }
        // The Mac took it. Its copy comes on the chat's stream; if that stream is down, the bubble still goes after 15 s
        // (the next snapshot shows the message).
        Task { try? await Task.sleep(for: .seconds(15)); outgoing.removeAll { $0.id == rid } }
    }
    private func deliver(_ rid: String, _ sid: String, _ text: String, images: [Data], files: [Attachment], steer: Bool) async throws {
        var receipts: [String] = []
        // receipts are scoped to this session; the host resolves them when the prompt arrives
        for f in files {
            sendStatus = String(localized: "Uploading \(f.name)…")
            let v = try await rpc("fileUploads/upload", ["agentId": sid, "request": ["data": f.data.base64EncodedString(), "name": f.name]]) as? J
            guard let r = v?["receiptId"] as? String else { throw Fail(String(localized: "Upload failed: \(f.name)")) }
            receipts.append(r)
        }
        sendStatus = nil
        let content = Self.promptContent(text, images: images, receipts: receipts)
        _ = try await rpc("session/prompt", ["request": ["requestId": rid, "sessionId": sid, "mode": steer ? "steer" : "queue", "content": content]])
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    /// The Mac's copy of a message sent from here (in the chat or in its queue): its "Sending…" bubble goes.
    private func arrived(_ messages: [J]) {
        let ids = Set(messages.compactMap(promptRequestId))
        if !ids.isEmpty { outgoing.removeAll { ids.contains($0.id) } }
    }

    static func promptContent(_ text: String, images: [Data], receipts: [String]) -> [J] {
        (text.isEmpty ? [] : [["type": "text", "text": text]])
            + images.map { ["type": "image", "mediaType": "image/jpeg", "data": $0.base64EncodedString()] }
            + receipts.map { ["type": "file", "receiptId": $0] }
    }

    func stop() async throws {
        guard let sid = current else { return }
        _ = try await rpc("session/cancel", ["request": ["sessionId": sid]])
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }

    /// Re-send a user line with its images (refetched from the host); fails instead of silently dropping one.
    func resend(_ line: Line) async throws {
        var imgs: [Data] = []
        for id in line.images {
            guard let d = await image(id)?.jpegData(compressionQuality: 0.8) else { throw Fail(String(localized: "Couldn't load an attached image")) }
            imgs.append(d)
        }
        try await prompt(line.text, images: imgs)
    }

    /// NSCache evicts under memory pressure, so long chats with many images can't grow memory unbounded.
    private let imageCache = NSCache<NSString, UIImage>()
    /// Bytes of one image the current session references (desktop's readAttachment); cached per attachment id.
    func image(_ id: String) async -> UIImage? {
        if let i = imageCache.object(forKey: id as NSString) { return i }
        guard let sid = current, let v = try? await rpc("session/attachment", ["request": ["sessionId": sid, "attachmentId": id]]) as? J,
              let b = v["data"] as? String, let d = Data(base64Encoded: b), let i = UIImage(data: d) else { return nil }
        imageCache.setObject(i, forKey: id as NSString)
        return i
    }

    /// Image `index` of the Damon reply `seq` (`replyImages` of its text), from the Mac's `reply-image` route: the phone names
    /// the reply and the index, never a path; the Mac reads the reply and checks the file. nil when the Mac has no route,
    /// refuses the image or the bytes are no picture: the card keeps the alt text. Only a lasting refusal (`lastingRefusal`:
    /// 404, 413, 415, or bytes that are no picture) is kept until the app starts again; a short-lived answer (429, 5xx) is
    /// asked again when the view shows again.
    func replyImage(_ sid: String, seq: Int, index: Int) async -> UIImage? {
        guard plus.contains("reply-image"), let fp = activeFp else { return nil }
        let key = "\(fp)|\(sid)|\(seq)|\(index)" as NSString
        if let i = imageCache.object(forKey: key) { return i }
        guard !refusedImages.contains(key as String) else { return nil }
        var c = URLComponents(); c.path = "/plus/reply-image"
        c.queryItems = [URLQueryItem(name: "sessionId", value: sid), URLQueryItem(name: "seq", value: String(seq)), URLQueryItem(name: "i", value: String(index))]
        // `wait`: the gateway relays two images at a time and the third waits without a byte (review 5), so the 5 s first
        // try of the address fallback would give up on it; the address that worked last waits up to 60 s.
        guard let (d, code) = try? await fetchMac(c.percentEncodedPath + "?" + (c.percentEncodedQuery ?? ""), nil, get: true, wait: 60) else { return nil }
        // ImageIO decodes off the main actor (review 3): a 20 MB image must not stop the chat's scrolling.
        let decoded = code == 200 ? await Task.detached(priority: .userInitiated) { downsampled(d) }.value : nil
        guard code == 200, let i = decoded else { if lastingRefusal(code) { refusedImages.insert(key as String) }; return nil }
        imageCache.setObject(i, forKey: key)
        return i
    }
    /// The reply images with a lasting refusal (`lastingRefusal`): not asked again until the app starts again.
    private var refusedImages = Set<String>()
    /// Screenshot test: the pictures that the Mac would give for the images of reply `seq` of the open chat (by index); the
    /// reply's other images count as refused.
    func setReplyImagesForTest(seq: Int, _ given: [Int: Data]) {
        guard let sid = current else { return }
        let fp = activeFp ?? "test"; activeFp = fp
        for n in 0..<8 {
            let key = "\(fp)|\(sid)|\(seq)|\(n)"
            if let d = given[n], let i = downsampled(d) { imageCache.setObject(i, forKey: key as NSString) } else { refusedImages.insert(key) }
        }
    }

    /// Queue edits like desktop's QueueDock: action is ["kind": "edit", "content": …] / ["kind": "remove"] / ["kind": "steer"].
    /// Nothing for a message whose editor is open or whose save runs (Queue edit).
    func updateQueue(_ itemId: String, _ action: J) async throws {
        guard let sid = current, editingQueued?.id != itemId else { return }
        try await queueAction(sid, itemId, action)
    }
    private func queueAction(_ sid: String, _ itemId: String, _ action: J) async throws {
        _ = try await rpc("session/updateQueue", ["request": ["sessionId": sid, "itemId": itemId, "action": action]])
    }

    func loadCatalog() async throws {
        let v = try await rpc("session/modelCatalog") as? J
        defaultModel = modelLabel(v?["default"] as? J)
        catalog = (v?["groups"] as? [J] ?? []).compactMap { g in
            guard let id = g["id"] as? String else { return nil }
            return ModelGroup(id: id, name: g["name"] as? String ?? id, models: (g["models"] as? [J] ?? []).compactMap { m in
                guard let mid = m["id"] as? String else { return nil }
                return Model(id: mid, name: m["name"] as? String ?? mid, efforts: ((m["reasoning"] as? J)?["efforts"] as? [J] ?? []).compactMap { $0["id"] as? String })
            })
        }
    }

    func selectModel(_ provider: String, _ m: String, _ effort: String?) async throws {
        guard let sid = current else { return }
        var r: J = ["sessionId": sid, "provider": provider, "model": m]; if let effort { r["reasoningEffort"] = effort }
        let v = try await rpc("session/selectModel", ["request": r]) as? J
        model = modelLabel(v?["selected"] as? J) ?? modelLabel(r)
    }

    /// The agent presets and the permission levels of the composer's chips.
    func loadPresets() async {
        if let v = try? await rpc("agentPresets/list") as? J {
            presets = (v["presets"] as? [J] ?? []).compactMap { p in
                (p["id"] as? String).map { Preset(id: $0, name: p["name"] as? String ?? presetLabel($0), broken: p["broken"] as? Bool ?? false, isDefault: p["isDefault"] as? Bool ?? false) }
            }
        }
        if let v = try? await rpc("permissionPresets/catalog") as? J {
            perms = (v["options"] as? [J] ?? []).compactMap { o in
                (o["value"] as? String).map { Preset(id: $0, name: permLabel($0, o["name"] as? String), broken: false) }
            }
        }
    }

    /// Same path as desktop's /permission popup; refresh so Sess.permission picks up the new currentValue.
    func selectPermission(_ v: String) async throws { try await execute("/permission \(v)"); try await loadSessions() }

    func selectPreset(_ id: String) async throws {
        guard let sid = current else { return }
        _ = try await rpc("agentPresets/select", ["agentId": sid, "agentPreset": id]); try await loadSessions()
    }

    /// Only writes if the user is still on the same session, so a slow reply never shows another session's goal.
    func loadGoal() async {
        guard let sid = current else { goal = nil; return }
        let g = Goal(try? await rpc("goals/get", ["agentId": sid]))
        if current == sid { goal = g }
    }

    func createGoal(_ objective: String) async throws {
        guard let sid = current else { return }
        _ = try await rpc("goals/create", ["agentId": sid, "request": ["objective": objective]]); await loadGoal()
    }

    /// New objective for the current goal; rounds and phase stay as they are.
    func editGoal(_ objective: String) async throws {
        guard let sid = current, let g = goal else { return }
        _ = try await rpc("goals/edit", ["agentId": sid, "ref": g.ref, "request": ["objective": objective]]); await loadGoal()
    }

    /// verb: pause | resume | complete | clear
    func goalAction(_ verb: String) async throws {
        guard let sid = current, let g = goal else { return }
        _ = try await rpc("goals/" + verb, ["agentId": sid, "ref": g.ref]); await loadGoal()
    }

    /// value nil = "let the Mac decide" (next handler, i.e. the desktop prompt).
    func answer(_ p: Prompt, _ value: Any?) async throws {
        prompts.removeAll { $0.id == p.id }
        if p.event == "userQuestions/answer" {
            // Projection question: nil = leave it for the Mac (nothing to hand back), value = answer directly.
            guard let value, let agent = p.agentId else { return }
            _ = try await rpc("userQuestions/answer", ["agentId": agent, "callId": p.id, "answer": value]); return
        }
        let outcome: J = value.map { ["kind": "result", "value": $0] } ?? ["kind": "next"]
        _ = try await rpc("$events/result", ["clientId": "mobile", "eventId": p.id, "outcome": outcome])
    }

    // shortcut: only notifies while iOS keeps the socket alive (seconds after backgrounding); real wake-ups need APNs via a relay, out of scope for LAN-only.
    /// `reminder`: a reminder of Damon's chat (Reminders on): the gateway's reminder alert (the title Reminder, the reply
    /// below it, the reminder sound, category and group).
    private func notify(_ title: String, _ detail: String, session sid: String?, reminder: Bool = false) {
        // The Mac pushes the same alerts through APNs (also while Tether is closed): no second, local one.
        guard shouldNotify(), damonAllows(sid), !pushOn, UIApplication.shared.applicationState != .active else { return }
        let c = UNMutableNotificationContent(); c.title = alertTitle(title, detail); c.sound = .default
        if reminder, notifyReminders {
            let text = c.title
            c.title = String(localized: "Reminder"); if text != title { c.body = text }
            c.sound = UNNotificationSound(named: UNNotificationSoundName("reminder.caf"))
            c.categoryIdentifier = "reminder"; c.threadIdentifier = "reminder"; c.relevanceScore = 1
        }
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: nil))
    }

    // MARK: Bonjour: _dshmobile._tcp with TXT fp=<sha256>, resolved to an IPv4 address.

    func browse() {
        if pathMon == nil {
            let m = NWPathMonitor()
            m.pathUpdateHandler = { path in Task { @MainActor in
                let w = path.usesInterfaceType(.wifi) || path.usesInterfaceType(.wiredEthernet)
                let tunnels = vpnTunnels(path.availableInterfaces.map(\.name))
                let tunnelsChanged = tunnels != self.tunnels; self.tunnels = tunnels
                if w != self.onWiFi {
                    self.onWiFi = w; if w { self.tsTried = false }
                    self.urlSession?.finishTasksAndInvalidate(); self.urlSession = nil // pooled sockets belong to the old interface; don't abort handshakes mid-flight
                    if self.pairing != nil, path.status == .satisfied { self.reconnect() } // Wi‑Fi ⇄ cellular: old route is dead, switch now
                } else if tunnelsChanged, self.state != .connected, self.pairing?.ts != nil, path.status == .satisfied {
                    // a tunnel just came up (Tailscale turned on by the user, an automation, or On Demand): don't sit out the backoff
                    self.reconnect(via: w ? nil : .tailscale)
                }
            } }
            m.start(queue: .main); pathMon = m
        }
        guard browser == nil else { return }
        let b = NWBrowser(for: .bonjourWithTXTRecord(type: "_dshmobile._tcp", domain: nil), using: .tcp)
        b.browseResultsChangedHandler = { results, _ in
            MainActor.assumeIsolated {
                for r in results {
                    guard case let .bonjour(txt) = r.metadata, let fp = txt["fp"].flatMap(normFp), case let .service(name, _, _, _) = r.endpoint else { continue }
                    self.resolve(r.endpoint, fp: fp, name: name)
                }
            }
        }
        b.start(queue: .main); browser = b
    }

    private func resolve(_ e: NWEndpoint, fp: String, name: String) {
        let params = NWParameters.tcp
        (params.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
        let c = NWConnection(to: e, using: params)
        c.stateUpdateHandler = { s in
            switch s {
            case .ready:
                if case let .hostPort(host, port)? = c.currentPath?.remoteEndpoint, case let .ipv4(a) = host {
                    let h = "\(a)".components(separatedBy: "%")[0]
                    if bonjourHost(h) { MainActor.assumeIsolated { self.found[fp] = Found(fp: fp, name: name, host: h, port: Int(port.rawValue)) } }
                }
                c.cancel()
            case .failed, .waiting: c.cancel()
            default: break
            }
        }
        c.start(queue: .main)
    }
}


// MARK: - App lock (Face ID, Touch ID or the device passcode)

/// The result of one unlock request.
enum UnlockResult: Equatable { case ok, cancelled, noPasscode, failed(String) }

/// Tether's app lock. While `on`, the app is locked when it starts and when it comes back from the background; the
/// user unlocks with Face ID, Touch ID or the device passcode. `inactive` (Control Center, the Face ID sheet itself, a
/// call) only covers the screen: it never locks, so the Face ID sheet cannot start a loop.
@MainActor final class AppLock: ObservableObject {
    @Published private(set) var on: Bool
    @Published private(set) var locked: Bool
    /// The screen is covered: locked, or inactive while on (the app switcher shows no chat).
    @Published private(set) var covered: Bool
    /// The reason the last unlock did not work; shown on the lock screen.
    @Published var message: String?
    /// A Face ID (or passcode) request runs: the Unlock button and the switch wait.
    @Published private(set) var asking = false
    /// One automatic ask per lock (at start, or back from the background). The Face ID sheet makes the app inactive and,
    /// when it closes, active again: without this a Cancel would show a new sheet at once, again and again. After that
    /// the user asks with the Unlock button.
    private var autoAsk: Bool
    private let defaults: UserDefaults
    private let authenticate: (String) async -> UnlockResult
    static let key = "appLock"

    init(defaults: UserDefaults = .standard, authenticate: @escaping (String) async -> UnlockResult = AppLock.deviceOwner) {
        self.defaults = defaults; self.authenticate = authenticate
        let on = defaults.bool(forKey: AppLock.key)
        self.on = on; locked = on; covered = on; autoAsk = on
    }

    /// A scene phase change of the app.
    func phase(_ p: ScenePhaseKind) {
        guard on else { covered = false; return }
        switch p {
        case .background: locked = true; covered = true; autoAsk = true
        case .inactive: covered = true
        case .active:
            if !locked { covered = false; return }
            covered = true
            if autoAsk { autoAsk = false; Task { await unlock() } }
        }
    }

    /// Asks once. A second call while one runs does nothing.
    func unlock() async {
        guard on, locked, !asking else { return }
        asking = true
        defer { asking = false }
        switch await authenticate(String(localized: "Unlock Tether to see your chats.")) {
        case .ok: locked = false; covered = false; message = nil
        case .cancelled: message = nil
        case .noPasscode:
            // No passcode on this iPhone: the lock cannot work. Turn it off instead of locking the user out.
            setStored(false); locked = false; covered = false
            message = String(localized: "Set a passcode on this iPhone to use the app lock. The lock is off.")
        case .failed(let m): message = m
        }
    }

    /// The Settings switch. Turning it on asks first, so a lock that the user cannot open never starts.
    @discardableResult func setOn(_ value: Bool) async -> Bool {
        guard value != on, !asking else { return on == value }
        if !value { setStored(false); locked = false; covered = false; return true }
        asking = true
        defer { asking = false }
        switch await authenticate(String(localized: "Turn on the app lock for Tether.")) {
        case .ok: setStored(true); message = nil; return true
        case .noPasscode: message = String(localized: "Set a passcode on this iPhone to use the app lock."); return false
        case .cancelled: return false
        case .failed(let m): message = m; return false
        }
    }

    private func setStored(_ v: Bool) { on = v; defaults.set(v, forKey: AppLock.key) }

    /// Face ID or Touch ID, with the device passcode as the fallback. A new context each time: an old one keeps its result.
    static func deviceOwner(_ reason: String) async -> UnlockResult {
        let ctx = LAContext()
        var e: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else {
            return e?.code == LAError.passcodeNotSet.rawValue ? .noPasscode : .failed(e?.localizedDescription ?? String(localized: "This iPhone cannot check who you are."))
        }
        do { return try await ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) ? .ok : .cancelled }
        catch let err as LAError {
            switch err.code {
            case .userCancel, .appCancel, .systemCancel: return .cancelled
            case .passcodeNotSet: return .noPasscode
            default: return .failed(err.localizedDescription)
            }
        } catch { return .failed(error.localizedDescription) }
    }

    /// The kind of lock this iPhone offers, for the switch's label.
    static var kind: LABiometryType {
        let ctx = LAContext()
        _ = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        return ctx.biometryType
    }
    /// The iPhone has a passcode (the lock needs one).
    static var available: Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) }
}

/// SwiftUI's ScenePhase without SwiftUI (Core.swift has no SwiftUI import).
enum ScenePhaseKind { case active, inactive, background }

// MARK: - Project memory (Composer Plus `/plus/memory-edit`)

/// One saved note.
struct MemoryNote: Identifiable, Equatable {
    let id: String; let text: String; let added: String?; let topic: String?
    /// The chat (and message) that the note came from (Memory note source link); nil for a note without one.
    var sourceSession: String? = nil; var sourceSeq: Int? = nil
    /// An automatic note that the user has not confirmed yet: it is not in the prompt of a chat.
    var trial = false
}
/// One project memory (or the global memory: `id == "global"`).
struct MemoryGroup: Identifiable, Equatable {
    let id: String, name: String, path: String?, count: Int, notes: [MemoryNote]
    init(id: String, name: String, path: String?, j: J) {
        self.id = id; self.name = name; self.path = path; count = j["count"] as? Int ?? 0
        notes = (j["files"] as? [J] ?? []).flatMap { f -> [MemoryNote] in
            let topic = f["topic"] as? String
            return (f["entries"] as? [J] ?? []).enumerated().compactMap { n, e in
                (e["text"] as? String).map { text in
                    let src = e["source"] as? J
                    return MemoryNote(id: "\(id)/\(topic ?? "")/\(n)", text: text, added: e["added"] as? String, topic: topic, sourceSession: src?["sessionId"] as? String, sourceSeq: src?["seq"] as? Int, trial: e["trial"] as? Bool ?? false)
                }
            }
        }
    }
}
/// A proposed change: add / edit / remove, where, and the text before and after.
struct MemoryChange: Identifiable, Equatable { let id: Int; let op: String; let place: String; let topic: String?; let before: String?; let text: String? }
/// The Mac's memory list, from a GET or from the answer of a preview or an apply.
func memoryGroups(_ o: J) -> (projects: [MemoryGroup], global: MemoryGroup) {
    let projects = (o["projects"] as? [J] ?? []).compactMap { p -> MemoryGroup? in
        guard let id = p["id"] as? String else { return nil }
        return MemoryGroup(id: id, name: p["name"] as? String ?? id, path: p["path"] as? String, j: p)
    }
    return (projects, MemoryGroup(id: "global", name: String(localized: "Global memory"), path: nil, j: o["global"] as? J ?? [:]))
}
func memoryChanges(_ o: J) -> [MemoryChange] {
    (o["changes"] as? [J] ?? []).enumerated().compactMap { n, c in
        guard let op = c["op"] as? String, ["add", "edit", "remove"].contains(op) else { return nil }
        let place = (c["scope"] as? String) == "global" ? String(localized: "Global memory") : c["name"] as? String ?? ""
        return MemoryChange(id: n, op: op, place: place, topic: c["topic"] as? String, before: c["before"] as? String, text: c["text"] as? String)
    }
}

/// Project memory on the phone: the notes by project, a preview of the changes that the Mac's default model proposes for
/// the user's words, and Apply. One preview or apply at a time (the button, the keyboard's Return and a second sheet all
/// go through `busy`); the Mac also refuses a second one (409).
@MainActor final class MemoryEditor: ObservableObject {
    struct Preview { let id: String?; let target: String; let changes: [MemoryChange]; let note: String; let skipped: Int; let hidden: Int }
    @Published private(set) var projects: [MemoryGroup] = []
    @Published private(set) var global = MemoryGroup(id: "global", name: "", path: nil, j: [:])
    @Published private(set) var loaded = false
    /// "preview" or "apply" while one runs.
    @Published private(set) var busy: String?
    @Published private(set) var preview: Preview?
    @Published private(set) var applied: Int?
    @Published var failed: String?
    private var call: (J?) async throws -> J
    private var loadSeq = 0
    init(call: @escaping (J?) async throws -> J) { self.call = call }
    /// The sheet's Client (known only once the view is on screen).
    func bind(_ call: @escaping (J?) async throws -> J) { self.call = call }
    private func take(_ o: J) { let g = memoryGroups(o); projects = g.projects; global = g.global; loaded = true }
    func load() async {
        loadSeq += 1; let mine = loadSeq
        // A good read keeps `failed`: after a refused Apply it is the reason (ask, apply and discard clear it).
        do { let o = try await call(nil); if mine == loadSeq, busy == nil { take(o) } }
        catch { if mine == loadSeq { failed = userText(error) } }
    }
    /// `target`: a project id, "global", or nil for every project. False when one runs or the text is empty or too long.
    @discardableResult func ask(_ target: String?, _ text: String) async -> Bool {
        let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard busy == nil, !words.isEmpty, words.count <= 2000 else { return false }
        busy = "preview"; failed = nil; preview = nil; applied = nil; loadSeq += 1
        defer { busy = nil }
        do {
            let project: Any = target ?? NSNull()
            let o = try await call(["preview": ["project": project, "text": words]])
            take(o)
            preview = Preview(id: o["id"] as? String, target: target ?? "all", changes: memoryChanges(o), note: o["note"] as? String ?? "", skipped: o["skipped"] as? Int ?? 0, hidden: o["hidden"] as? Int ?? 0)
            return true
        } catch { failed = userText(error); return false }
    }
    @discardableResult func apply() async -> Bool {
        guard busy == nil, let id = preview?.id else { return false }
        busy = "apply"; failed = nil; loadSeq += 1
        defer { busy = nil }
        do {
            let o = try await call(["apply": id])
            take(o); preview = nil; applied = o["applied"] as? Int ?? 0
            return true
        } catch {
            failed = userText(error)
            // Nothing was saved. A refused or changed memory (409) or a gone preview (410): the preview cannot apply any more.
            if let f = error as? Fail, f.status == 409 || f.status == 410 { preview = nil; Task { await load() } }
            return false
        }
    }
    func discard() { if busy == nil { preview = nil; applied = nil; failed = nil } }

    // MARK: Memory version history (`/plus/memory-history`)
    struct Version: Identifiable, Equatable { let id: String; let time: Double; let actor: String; let notes: Int }
    struct OpenVersion: Equatable { let id: String; let time: Double; let patch: String; let truncated: Bool; let version: String }
    /// The memory whose versions show ("global" or a project id), or nil.
    @Published private(set) var historyScope: String?
    @Published private(set) var versions: [Version] = []
    @Published private(set) var openVersion: OpenVersion?
    @Published private(set) var restored = false
    private var historyCall: ([String: String], J?) async throws -> J = { _, _ in [:] }
    private var historySeq = 0
    func bindHistory(_ call: @escaping ([String: String], J?) async throws -> J) { historyCall = call }
    @discardableResult func openHistory(_ scope: String) async -> Bool {
        guard busy == nil else { return false }
        historySeq += 1; let mine = historySeq
        historyScope = scope; versions = []; openVersion = nil; restored = false; failed = nil; preview = nil; applied = nil
        do {
            let o = try await historyCall(["scope": scope], nil)
            if mine == historySeq { versions = (o["versions"] as? [J] ?? []).compactMap(memoryVersion) }
        } catch { if mine == historySeq { failed = userText(error) } }
        return true
    }
    func closeHistory() { if busy == nil { historySeq += 1; historyScope = nil; versions = []; openVersion = nil; restored = false } }

    // MARK: Export to AGENTS.md (`/plus/memory-export`)
    struct Export: Equatable { let project: String; let id: String?; let patch: String; let truncated: Bool; let created: Bool }
    @Published private(set) var exported: Export?
    @Published private(set) var exportDone = false
    private var exportCall: (J) async throws -> J = { _ in [:] }
    func bindExport(_ call: @escaping (J) async throws -> J) { exportCall = call }
    @discardableResult func exportPreview(_ project: String) async -> Bool {
        guard busy == nil else { return false }
        busy = "export"; failed = nil; exported = nil; exportDone = false; preview = nil; applied = nil
        defer { busy = nil }
        do {
            let o = try await exportCall(["preview": ["project": project]])
            exported = Export(project: project, id: o["id"] as? String, patch: o["patch"] as? String ?? "", truncated: o["truncated"] as? Bool ?? false, created: o["created"] as? Bool ?? false)
            return true
        } catch { failed = userText(error); return false }
    }
    @discardableResult func exportApply() async -> Bool {
        guard busy == nil, let id = exported?.id else { return false }
        busy = "export"; failed = nil
        defer { busy = nil }
        do { _ = try await exportCall(["apply": id]); exported = nil; exportDone = true; return true }
        catch {
            failed = userText(error)
            if let f = error as? Fail, f.status == 409 || f.status == 410 { exported = nil }
            return false
        }
    }
    func exportDiscard() { if busy == nil { exported = nil; exportDone = false } }

    // MARK: Copy notes to another project (`/plus/memory-copy`)
    struct CopyTarget: Identifiable, Equatable { let id: String; let title: String; let path: String; let memory: String }
    /// The memory whose notes are picked ("global" or a project id), the picked notes, and dsh's projects.
    @Published private(set) var copyFrom: String?
    @Published private(set) var copyPicked: [MemoryNote] = []
    @Published private(set) var copyTargets: [CopyTarget] = []
    @Published private(set) var copied: (count: Int, skipped: Int, to: String)?
    private var copyCall: (J?) async throws -> J = { _ in [:] }
    func bindCopy(_ call: @escaping (J?) async throws -> J) { copyCall = call }
    @discardableResult func startCopy(_ from: String) async -> Bool {
        guard busy == nil else { return false }
        copyFrom = from; copyPicked = []; copyTargets = []; copied = nil; failed = nil
        do {
            let o = try await copyCall(nil)
            copyTargets = (o["projects"] as? [J] ?? []).compactMap { p in
                guard let id = p["workspaceId"] as? String, let m = p["memory"] as? String, m != from else { return nil }
                return CopyTarget(id: id, title: p["title"] as? String ?? id, path: p["path"] as? String ?? "", memory: m)
            }
        } catch { failed = userText(error) }
        return true
    }
    func pick(_ note: MemoryNote) {
        guard busy == nil, copyFrom != nil else { return }
        if copyPicked.contains(note) { copyPicked.removeAll { $0 == note } } else { copyPicked.append(note) }
    }
    func cancelCopy() { if busy == nil { copyFrom = nil; copyPicked = []; copyTargets = [] } }

    // MARK: Stale notes (`/plus/memory-stale`): read-only, beside any other action; the newest check wins.
    /// What each stale note of the checked project names that the project does not have: "\(topic)/\(text)" → lines.
    @Published private(set) var stale: [String: [String]] = [:]
    @Published private(set) var staleProject: String?
    private var staleCall: (String) async throws -> J = { _ in [:] }
    private var staleSeq = 0
    func bindStale(_ call: @escaping (String) async throws -> J) { staleCall = call }
    static func staleKey(_ topic: String?, _ text: String) -> String { "\(topic ?? "")\u{0}\(text)" }
    func checkStale(_ project: String?) async {
        staleSeq += 1; let mine = staleSeq
        guard let project else { stale = [:]; staleProject = nil; return }
        do {
            let o = try await staleCall(project)
            guard mine == staleSeq else { return }
            var out: [String: [String]] = [:]
            for n in o["notes"] as? [J] ?? [] {
                guard let text = n["text"] as? String else { continue }
                out[Self.staleKey(n["topic"] as? String, text)] = (n["missing"] as? [J] ?? []).compactMap { m in
                    guard let name = m["name"] as? String else { return nil }
                    switch m["kind"] as? String {
                    case "path": return String(localized: "file not found: \(name)")
                    case "script": return String(localized: "npm script not found: \(name)")
                    case "branch": return String(localized: "branch not found: \(name)")
                    default: return nil
                    }
                }
            }
            stale = out; staleProject = project
        } catch { if mine == staleSeq { stale = [:]; staleProject = nil } }
    }
    /// All the picked notes go to the project, or none (the Mac refuses all of them when one cannot be saved).
    @discardableResult func copy(to target: CopyTarget) async -> Bool {
        guard busy == nil, let from = copyFrom, !copyPicked.isEmpty else { return false }
        busy = "copy"; failed = nil; loadSeq += 1
        defer { busy = nil }
        do {
            let notes: [J] = copyPicked.map { ["topic": $0.topic as Any? ?? NSNull(), "text": $0.text] }
            let o = try await copyCall(["copy": ["from": from, "notes": notes, "to": target.id]])
            take(o); copied = (o["copied"] as? Int ?? 0, o["skipped"] as? Int ?? 0, target.title)
            copyFrom = nil; copyPicked = []; copyTargets = []
            return true
        } catch { failed = userText(error); return false }
    }
    @discardableResult func open(version id: String) async -> Bool {
        guard busy == nil, let scope = historyScope else { return false }
        historySeq += 1; let mine = historySeq
        openVersion = nil; failed = nil; restored = false
        do {
            let o = try await historyCall(["scope": scope, "id": id], nil)
            guard mine == historySeq, let v = o["version"] as? String else { return false }
            openVersion = OpenVersion(id: id, time: o["time"] as? Double ?? 0, patch: o["patch"] as? String ?? "", truncated: o["truncated"] as? Bool ?? false, version: v)
            return true
        } catch { if mine == historySeq { failed = userText(error) }; return false }
    }
    /// Restore the open version: all or none, only while the memory is as it was when the version opened (else 409).
    @discardableResult func restore() async -> Bool {
        guard busy == nil, let scope = historyScope, let v = openVersion else { return false }
        busy = "restore"; failed = nil; loadSeq += 1; historySeq += 1
        defer { busy = nil }
        do {
            let o = try await historyCall([:], ["restore": ["scope": scope, "id": v.id, "version": v.version]])
            take(o); versions = (o["versions"] as? [J] ?? []).compactMap(memoryVersion); openVersion = nil; restored = true
            return true
        } catch {
            failed = userText(error)
            if let f = error as? Fail, f.status == 409 || f.status == 404 { openVersion = nil; Task { await load() } }
            return false
        }
    }
}
/// The Use project memory item: nil (hidden) while the feature or Project memory is off, or in a subagent chat (it follows
/// its root chat); else whether the memory is off for this chat.
func memoryChatState(_ o: J) -> Bool? {
    guard o["on"] as? Bool == true, o["memory"] as? Bool == true, o["root"] as? Bool != true else { return nil }
    return o["off"] as? Bool == true
}
func memoryVersion(_ v: J) -> MemoryEditor.Version? {
    guard let id = v["id"] as? String else { return nil }
    return MemoryEditor.Version(id: id, time: v["time"] as? Double ?? 0, actor: v["actor"] as? String ?? "", notes: v["notes"] as? Int ?? 0)
}

/// Continue in a new chat (Composer Plus on the Mac): the Mac writes a handoff note with the chat's own model; the user
/// edits it; Start makes a new chat in the same project with the note and a link to the old chat, and the phone opens it.
/// One write or start at a time (the buttons and a second sheet all go through `busy`); the Mac also refuses a second one.
@MainActor final class HandoffEditor: ObservableObject {
    /// "write" or "start" while one runs.
    @Published private(set) var busy: String?
    @Published var note = ""
    @Published var failed: String?
    private var call: (J) async throws -> J
    init(call: @escaping (J) async throws -> J) { self.call = call }
    func bind(_ call: @escaping (J) async throws -> J) { self.call = call }
    @discardableResult func write(_ sessionId: String) async -> Bool {
        guard busy == nil else { return false }
        busy = "write"; failed = nil
        defer { busy = nil }
        do {
            let o = try await call(["sessionId": sessionId])
            note = o["note"] as? String ?? ""
            return true
        } catch { failed = userText(error); return false }
    }
    /// The new chat's id, or nil when it did not start (the reason stays in `failed`).
    func start(_ sessionId: String) async -> String? {
        let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
        guard busy == nil, !text.isEmpty, note.utf16.count <= 12000 else { return nil }
        busy = "start"; failed = nil
        defer { busy = nil }
        do {
            let o = try await call(["sessionId": sessionId, "note": note, "start": true])
            return o["sessionId"] as? String
        } catch { failed = userText(error); return nil }
    }
}

/// Report an issue (Composer Plus on the Mac): the Mac's default model writes an English issue draft from the type and the
/// text; Open issue runs the Mac's own `gh` in the Composer Plus repository. One draft or open at a time (every button goes
/// through `busy`); the Mac also refuses a second open, and the same text again answers the earlier issue.
@MainActor final class IssueReporter: ObservableObject {
    static let kinds = ["bug", "feature", "improvement", "translation", "question"]
    /// "draft" or "open" while one runs.
    @Published private(set) var busy: String?
    @Published var kind = "bug"
    @Published var text = ""
    @Published var title = ""
    @Published var body = ""
    @Published var failed: String?
    @Published private(set) var issueURL: URL?
    @Published private(set) var issueNumber: Int?
    private var call: (J) async throws -> J
    init(call: @escaping (J) async throws -> J) { self.call = call }
    func bind(_ call: @escaping (J) async throws -> J) { self.call = call }
    func draft() async {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard busy == nil, !t.isEmpty, t.count <= 4000 else { return }
        busy = "draft"; failed = nil; issueURL = nil; issueNumber = nil
        defer { busy = nil }
        do {
            let o = try await call(["type": kind, "text": t])
            title = o["title"] as? String ?? ""; body = o["body"] as? String ?? ""
        } catch { failed = userText(error) }
    }
    /// Open the issue as the user sees it; done: the report clears and the link stays.
    func open() async {
        guard busy == nil, !title.trimmingCharacters(in: .whitespaces).isEmpty, !body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        busy = "open"; failed = nil
        defer { busy = nil }
        do {
            let o = try await call(["title": title, "body": body, "open": true])
            let issue = o["issue"] as? J
            issueURL = (issue?["url"] as? String).flatMap(URL.init(string:)); issueNumber = issue?["number"] as? Int
            text = ""; title = ""; body = ""
        } catch { failed = userText(error) }
    }
}

/// Context breakdown (Composer Plus on the Mac): one part of the chat's model context, with its tokens.
struct ContextPart: Identifiable { let id: String; let tokens: Int; let count: Int; let labels: [(label: String, tokens: Int)] }
/// The Mac's `GET /plus/context` answer: the parts (biggest first), the total and the context window (when known).
func contextParts(_ o: J) -> (parts: [ContextPart], total: Int, window: Int?, model: String?) {
    let parts = (o["parts"] as? [J] ?? []).compactMap { p -> ContextPart? in
        guard let id = p["part"] as? String, let tokens = p["tokens"] as? Int else { return nil }
        let labels = (p["labels"] as? [J] ?? []).compactMap { l -> (String, Int)? in
            guard let name = l["label"] as? String, let n = l["tokens"] as? Int else { return nil }
            return (name, n)
        }
        return ContextPart(id: id, tokens: tokens, count: p["count"] as? Int ?? 0, labels: labels)
    }
    let window = (o["window"] as? Int).flatMap { $0 > 0 ? $0 : nil }
    return (parts, o["total"] as? Int ?? parts.reduce(0) { $0 + $1.tokens }, window, o["model"] as? String)
}

// MARK: - Task board (Composer Plus on the Mac: /plus/board-chats)

/// One card of the task board: a dsh chat with its live state, as the desktop board shows it.
struct BoardCard: Identifiable, Equatable {
    let id: String; let title: String; let prompt: String; let tags: [String]; let project: String?; let updated: Date?
    /// "waiting" (orange: an approval, a question or a plan review waits), "running", "unread" (green) or "read".
    let state: String
}
/// A project of the board: a DSH workspace (a Branch per chat folder counts as its repository). `recent`: a chat of it
/// waits, runs, finished unseen or changed in the last 2 hours (the Recent projects rule). `waiting`: a chat of it waits for
/// you (the orange dot of the project list).
struct BoardProject: Identifiable, Equatable { let id: String; let name: String; let path: String; var recent = false; var waiting = false }
/// The board's project list: each word of `query` in the name (case and accents ignored), only recent ones when `recentOnly`.
func boardProjectList(_ projects: [BoardProject], query: String, recentOnly: Bool) -> [BoardProject] {
    projects.filter { (!recentOnly || $0.recent) && searchHit(query, $0.name) }
}
/// The Mac's record of a chat that the board started: its prompt and the tags that AI wrote.
struct BoardMeta: Equatable { let prompt: String; let tags: [String] }

/// The progress line of a running card (`GET /plus/board-progress?sessionId=`): the AI summary in AI mode, else the step
/// of the todo list, else the tool that runs now (or the last one), else the agent's last line. nil when there is none.
func boardProgressLine(_ o: J) -> String? {
    if let s = o["summary"] as? String, !s.isEmpty { return s }
    let todos = o["todos"] as? J
    if let total = (todos?["total"] as? NSNumber)?.intValue, total > 0, let cur = todos?["current"] as? String, !cur.isEmpty {
        let n = min(((todos?["done"] as? NSNumber)?.intValue ?? 0) + 1, total)
        return String(localized: "Step \(n) of \(total): \(cur)")
    }
    if let tool = o["tool"] as? J, let name = tool["name"] as? String, !name.isEmpty {
        let step = (tool["detail"] as? String).flatMap { $0.isEmpty ? nil : "\(name) · \($0)" } ?? name
        return tool["running"] as? Bool == true ? String(localized: "Now: \(step)") : String(localized: "Last step: \(step)")
    }
    if let said = o["said"] as? String, !said.isEmpty { return said }
    return nil
}

/// The Mac's `{rev, chats: {id: {prompt, tags, at}}, hidden: [id]}`.
func boardMeta(_ o: J) -> [String: BoardMeta] {
    var out: [String: BoardMeta] = [:]
    for (id, v) in o["chats"] as? J ?? [:] {
        guard let m = v as? J, let p = m["prompt"] as? String else { continue }
        out[id] = BoardMeta(prompt: p, tags: m["tags"] as? [String] ?? [])
    }
    return out
}
/// The board from the phone's own lists, with the desktop board's rules: a chat that waits for you (a prompt of it is
/// open) is in Review, a running chat (or one whose subagent runs) in Doing, every other chat in Done (green while it is
/// unread). Archived and subagent chats are left out; a blank chat (no message yet) shows only when it is `task`, the new
/// task, as the first card of Doing. `hidden`: finished chats that the user took off the board (swipe and Clear all); they
/// are left out of Done only (they are in `removed`, newest first), so a hidden chat that runs or waits again shows.
/// `project` is a workspace id or "all".
func boardColumns(sessions: [Sess], workspaces: [Workspace], archived: Set<String>, waiting: Set<String>, finished: Set<String>,
                  meta: [String: BoardMeta], task: String? = nil, hidden: Set<String> = [], project: String, now: Date = Date()) -> (projects: [BoardProject], columns: [(status: String, cards: [BoardCard])], removed: [BoardCard]) {
    let trim = { (p: String) -> String in p.count > 1 && p.hasSuffix("/") ? String(p.dropLast()) : p }
    let byPath = Dictionary(workspaces.map { (trim($0.path), $0) }, uniquingKeysWith: { a, _ in a })
    var owner: [String: Workspace] = [:]
    for w in workspaces {
        let p = trim(w.path)
        if let r = p.range(of: "/.worktrees/"), !p[r.upperBound...].contains("/"), let repo = byPath[String(p[..<r.lowerBound])] { owner[w.id] = repo } else { owner[w.id] = w }
    }
    var projectOf: [String: String] = [:]
    for w in workspaces { for s in w.sessions where projectOf[s] == nil { projectOf[s] = owner[w.id]?.id } }
    let busy = runningIds(sessions)
    let recent = Set(sessions.filter { $0.parent == nil && !$0.blank && !archived.contains($0.id) && recentChat($0, busy: busy, now: now, open: nil, waiting: waiting, finished: finished) }.compactMap { projectOf[$0.id] })
    let waits = Set(sessions.filter { $0.parent == nil && !archived.contains($0.id) && waiting.contains($0.id) }.compactMap { projectOf[$0.id] })
    let projects = workspaces.filter { owner[$0.id]?.id == $0.id }.map { BoardProject(id: $0.id, name: $0.title, path: $0.path, recent: recent.contains($0.id), waiting: waits.contains($0.id)) }
        .sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
    let names = Dictionary(projects.map { ($0.id, $0.name) }, uniquingKeysWith: { a, _ in a })
    var columns: [String: [BoardCard]] = ["doing": [], "review": [], "done": []]
    var draft: BoardCard?
    var removed: [BoardCard] = []
    for s in sessions where s.parent == nil && !archived.contains(s.id) && (!s.blank || s.id == task) {
        let p = projectOf[s.id]
        if project != "all", p != project { continue }
        if s.blank {
            draft = BoardCard(id: s.id, title: String(localized: "New task"), prompt: "", tags: [], project: p.flatMap { names[$0] }, updated: s.updated, state: "draft")
            continue
        }
        let state = waiting.contains(s.id) ? "waiting" : busy.contains(s.id) ? "running" : finished.contains(s.id) ? "unread" : "read"
        let m = meta[s.id]
        let card = BoardCard(id: s.id, title: s.title, prompt: m?.prompt ?? "", tags: m?.tags ?? [], project: p.flatMap { names[$0] }, updated: s.updated, state: state)
        if state != "waiting", state != "running", hidden.contains(s.id) { removed.append(card); continue }
        columns[state == "waiting" ? "review" : state == "running" ? "doing" : "done", default: []].append(card)
    }
    let newest = { (a: BoardCard, b: BoardCard) in (a.updated ?? .distantPast) > (b.updated ?? .distantPast) }
    // No Todo column, as on the Mac: the new task waits for its first message as the first card of Doing.
    return (projects, ["doing", "review", "done"].map { st in
        let cards = (columns[st] ?? []).sorted(by: newest)
        return (st, st == "doing" ? (draft.map { [$0] } ?? []) + cards : cards)
    }, removed.sorted(by: newest))
}

/// Clear all takes only the read cards of Done: an unread (green) card stays, its answer is not seen yet.
func boardClearIds(_ done: [BoardCard]) -> [String] { done.filter { $0.state == "read" }.map(\.id) }

/// Done as the Mac shows it: the unread (green) cards; a card that you read leaves them for Recently finished (`recent`,
/// newest first). `shown`: how many read cards Recently finished shows (10, then Show N older).
func boardDoneSplit(_ done: [BoardCard], shown: Int = 10) -> (unread: [BoardCard], recent: [BoardCard], recentCount: Int) {
    let read = done.filter { $0.state == "read" }
    return (done.filter { $0.state != "read" }, Array(read.prefix(max(0, shown))), read.count)
}

/// The column that the board opens on: Review when a chat waits for you, else Doing; a shown column stays.
func boardStartColumn(_ columns: [(status: String, cards: [BoardCard])], current: String? = nil) -> String {
    if let current, columns.contains(where: { $0.status == current }) { return current }
    return columns.first { $0.status == "review" }?.cards.isEmpty == false ? "review" : "doing"
}

/// The board project of a chat: its workspace, or the repository's workspace for a Branch per chat folder; "all" when none.
func boardProjectOf(_ session: String, workspaces: [Workspace]) -> String {
    guard let w = workspaces.first(where: { $0.sessions.contains(session) }) else { return "all" }
    let trim = { (p: String) -> String in p.count > 1 && p.hasSuffix("/") ? String(p.dropLast()) : p }
    let p = trim(w.path)
    if let r = p.range(of: "/.worktrees/"), !p[r.upperBound...].contains("/") {
        let repo = String(p[..<r.lowerBound])
        return workspaces.first { trim($0.path) == repo }?.id ?? w.id
    }
    return w.id
}

/// The Task board row of the chat menu: the Mac has the route and its board switch is not off (unknown shows it, an
/// older gateway has no switch route to read).
func showsBoardRow(plus: Set<String>, on: Bool?) -> Bool { plus.contains("board-chats") && on != false }

/// Task board on the phone: the Mac's record of the board's chats (the tags) and the chats taken off the board. The columns
/// come from the phone's own chat list (`boardColumns`); New task is `Client.boardNewTask`.
@MainActor final class TaskBoard: ObservableObject {
    @Published private(set) var meta: [String: BoardMeta] = [:]
    /// The Mac's list of chats taken off the board (swipe and Clear all); nil from an older Mac, which has neither.
    @Published private(set) var hidden: Set<String>?
    /// The ids of the hide or put back that runs now: they move at once. One change of the list at a time.
    @Published private(set) var hiding: Set<String>?
    @Published private(set) var unhiding: Set<String>?
    /// The reason of a change that failed (the cards move back).
    @Published var hideFailed: String?
    /// The ids of the last removal while its Undo shows (`undoSeconds`).
    @Published private(set) var undo: [String]?
    var undoSeconds: Double = 8
    private var undoTimer: Task<Void, Never>?
    /// What the board leaves out of Done now.
    var shownHidden: Set<String> { (hidden ?? []).union(hiding ?? []).subtracting(unhiding ?? []) }
    var changing: Bool { hiding != nil || unhiding != nil }
    @Published private(set) var loaded = false
    /// The Mac has the board switched off (409).
    @Published private(set) var off = false
    /// The Mac's plugin has no board route (404): an older Composer Plus.
    @Published private(set) var missing = false
    @Published private(set) var readFailed: String?
    /// The progress line of each running card that the sheet shows (`loadProgress`).
    @Published private(set) var progress: [String: String] = [:]
    private var call: ([String: String], J?) async throws -> J
    private var rev: String?
    private var seq = 0
    /// `call(query, body)`: a GET with the query when `body` is nil, else a POST.
    init(call: @escaping ([String: String], J?) async throws -> J) { self.call = call }
    func bind(_ call: @escaping ([String: String], J?) async throws -> J) { self.call = call }
    private var progressCall: ((String) async throws -> J)?
    func bindProgress(_ call: @escaping (String) async throws -> J) { progressCall = call }
    /// The progress of the running cards, at most 8 (the newest first): one read each. A chat that stopped, an older Mac
    /// (404) or a failed read has no line. Only the ids given stay.
    func loadProgress(_ ids: [String]) async {
        guard let progressCall else { return }
        var next: [String: String] = [:]
        for id in ids.prefix(8) {
            if let o = try? await progressCall(id), let line = boardProgressLine(o) { next[id] = line }
        }
        if !Task.isCancelled { progress = next }
    }

    func load() async {
        seq += 1; let mine = seq
        do {
            let o = try await call(rev.map { ["rev": $0] } ?? [:], nil)
            guard mine == seq else { return }
            off = false; missing = false; readFailed = nil; loaded = true
            if o["same"] as? Bool == true { return }
            meta = boardMeta(o); rev = (o["rev"] as? NSNumber).map { $0.stringValue }
            hidden = (o["hidden"] as? [String]).map(Set.init)
        } catch {
            guard mine == seq, !Task.isCancelled, !(error is CancellationError) else { return }
            let f = error as? Fail
            if f?.status == 409 { off = true; return }
            if f?.status == 404 { missing = true; return }
            readFailed = userText(error)
        }
    }

    /// Swipe on a Done card, Clear all: take `ids` off the board (the chats stay in DSH). One change of the list at a time (a
    /// second one while one runs does nothing, also Undo and Put back); the cards go at once; the Mac merges the ids into its
    /// newest list and answers it, and a read that started before that answer is dropped. A failure brings the cards back
    /// and keeps its reason in `hideFailed`. After it, Undo shows for `undoSeconds`.
    @discardableResult func hide(_ ids: [String]) async -> Bool {
        let list = unique(ids)
        guard await change("hide", list) else { return false }
        undo = list
        undoTimer?.cancel()
        let wait = undoSeconds
        undoTimer = Task { [weak self] in
            try? await Task.sleep(for: .seconds(wait))
            if !Task.isCancelled { self?.undo = nil }
        }
        return true
    }
    /// Undo: put back the cards of the last removal.
    @discardableResult func undoLast() async -> Bool {
        guard let ids = undo, !changing else { return false }
        dropUndo()
        return await change("unhide", ids)
    }
    /// Put back on the Removed list: the card shows in Done again.
    @discardableResult func unhide(_ ids: [String]) async -> Bool {
        let ok = await change("unhide", unique(ids))
        if ok { dropUndo() }
        return ok
    }
    func dropUndo() { undoTimer?.cancel(); undoTimer = nil; undo = nil }
    private func unique(_ ids: [String]) -> [String] { var seen = Set<String>(); return ids.filter { !$0.isEmpty && seen.insert($0).inserted } }
    private func change(_ kind: String, _ list: [String]) async -> Bool {
        guard !changing, let before = hidden, !list.isEmpty else { return false }
        seq += 1
        if kind == "hide" { hiding = Set(list) } else { unhiding = Set(list) }
        hideFailed = nil
        defer { hiding = nil; unhiding = nil }
        do {
            let o = try await call([:], [kind: list])
            seq += 1
            hidden = (o["hidden"] as? [String]).map(Set.init) ?? (kind == "hide" ? before.union(list) : before.subtracting(list)); rev = nil
            return true
        } catch {
            if !(error is CancellationError) { hideFailed = userText(error) }
            return false
        }
    }
}

// MARK: - Damon's status panel (Composer Plus `assistantTodos`)

/// An item of the assistant chat's to-do list. `text` and `waiting.reason` are the Mac's data: shown, never read as words
/// of Tether.
struct StatusItem: Identifiable { let id, text, owner: String; let projectId: String?; let waiting: (reason: String, since: Date)?; var created = Date(timeIntervalSince1970: 0) }
/// One Get suggestions card of the Mac's status panel (the Host cleaned it at `status_suggestions_set`; shown as data).
struct StatusSuggestion { let project: String?; let title, text, why, source: String; let unverified: Bool }
struct StatusTask: Identifiable { let id, title, state: String; let started: Date; let ended: Date?; let result: String?; let chat: Bool }
struct StatusChat: Identifiable { let id, title: String; let updated: Date?; let running: Bool }
struct StatusProject: Identifiable { let id, title: String; let count: Int; let chats: [StatusChat] }
struct StatusGroup { let owner: String; let items: [StatusItem]; let waiting: Int }
/// The panel as the Mac's web panel groups it (client.js `statusParts`; test/fixtures/status-panel.json is the table of
/// both): the owner groups (yours first, an empty group left out), the items that wait longer than `todoOverdue`, the live
/// tasks (working, waiting) and the ended ones, today's newest outage (the rows that it continued and the count of the
/// other chats), today's summary (only one that the Host marks `show`: a Get summary answer or the morning summary, not a
/// news turn's) and each project's summary line. `translating`: the Mac translates result lines now (read again soon).
struct StatusView {
    var groups: [StatusGroup] = []; var overdue: Set<String> = []
    var live: [StatusTask] = []; var ended: [StatusTask] = []
    var outage: (at: Date, resumed: Set<String>, others: Int)?
    var summary: (at: Date, projects: [(project: String, text: String)])?
    var projects: [StatusProject] = []; var lines: [String: String] = [:]
    var suggestions: [StatusSuggestion] = []
    var at: Date?; var on = true; var translating = false
}
/// client.js TODO_OVERDUE_MS (24 h), in seconds.
let todoOverdue: TimeInterval = 86400
/// client.js `foldText`: NFKD, without marks, lower case with the Turkish rule (the summary names a project in any case).
func statusFold(_ s: String) -> String {
    String(String.UnicodeScalarView(s.decomposedStringWithCompatibilityMapping.unicodeScalars.filter { ![.nonspacingMark, .spacingMark, .enclosingMark].contains($0.properties.generalCategory) })).lowercased(with: Locale(identifier: "tr"))
}
private func msDate(_ v: Any?) -> Date? { (v as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } }
private func statusItems(_ o: J) -> [StatusItem] {
    (o["items"] as? [J] ?? []).compactMap { i in
        guard let id = i["id"] as? String, let text = i["text"] as? String else { return nil }
        let w = i["waiting"] as? J
        let waiting = (w?["reason"] as? String).flatMap { r in msDate(w?["since"]).map { (r, $0) } }
        // A malformed scope must not silently become an unassigned handover.
        let projectId = i["projectId"].map { $0 as? String ?? "" }
        return StatusItem(id: id, text: text, owner: i["owner"] as? String == "agent" ? "agent" : "user", projectId: projectId, waiting: waiting, created: msDate(i["created"]) ?? Date(timeIntervalSince1970: 0))
    }
}
private func statusTasks(_ o: J) -> [StatusTask] {
    (o["tasks"] as? [J] ?? []).compactMap { t in
        guard let id = t["id"] as? String, let state = t["state"] as? String, let started = msDate(t["started"]) else { return nil }
        return StatusTask(id: id, title: t["title"] as? String ?? id, state: state, started: started, ended: msDate(t["ended"]), result: t["result"] as? String, chat: t["chat"] as? Bool == true)
    }
}
/// The Host's answer to `GET /plus/assistant-todos?sessionId=` as the panel shows it at `now` (`cal`: the phone's calendar,
/// as the web panel's `sameDay` uses the browser's time zone).
func statusView(_ o: J, now: Date, cal: Calendar = .current) -> StatusView {
    var v = StatusView(); v.on = o["on"] as? Bool != false; v.at = msDate(o["at"]); v.translating = o["translating"] as? Bool == true
    let items = statusItems(o)
    v.groups = ["user", "agent"].compactMap { owner in
        let rows = items.filter { $0.owner == owner }
        return rows.isEmpty ? nil : StatusGroup(owner: owner, items: rows, waiting: rows.filter { $0.waiting != nil }.count)
    }
    v.overdue = Set(items.filter { $0.waiting.map { now.timeIntervalSince($0.since) >= todoOverdue } ?? false }.map(\.id))
    let tasks = statusTasks(o)
    let isLive = { (t: StatusTask) in t.state == "running" || t.state == "waiting" }
    v.live = tasks.filter(isLive); v.ended = tasks.filter { !isLive($0) }
    if let out = o["outage"] as? J, let at = msDate(out["at"]), let chats = out["chats"] as? [J], cal.isDate(at, inSameDayAs: now) {
        let ids = chats.compactMap { $0["id"] as? String }, listed = Set(tasks.map(\.id))
        v.outage = (at, Set(ids), ids.filter { !listed.contains($0) }.count)
    }
    if let s = o["summary"] as? J, s["show"] as? Bool == true, let at = msDate(s["at"]), let ps = s["projects"] as? [J], cal.isDate(at, inSameDayAs: now) {
        v.summary = (at, ps.compactMap { p in (p["project"] as? String).flatMap { n in (p["text"] as? String).map { (n, $0) } } })
    }
    if let sg = o["suggest"] as? J, let items = sg["items"] as? [J] {
        v.suggestions = items.compactMap { i in
            guard let title = i["title"] as? String, !title.isEmpty, let text = i["text"] as? String, !text.isEmpty,
                  let why = i["why"] as? String, let source = i["source"] as? String else { return nil }
            return StatusSuggestion(project: i["project"] as? String, title: title, text: text, why: why, source: source, unverified: i["unverified"] as? Bool == true)
        }
    }
    v.projects = (o["projects"] as? [J] ?? []).compactMap { p in
        guard let id = p["id"] as? String else { return nil }
        let chats: [StatusChat] = (p["chats"] as? [J] ?? []).compactMap { c in (c["id"] as? String).map { StatusChat(id: $0, title: c["title"] as? String ?? $0, updated: msDate(c["updated"]), running: c["running"] as? Bool == true) } }
        return StatusProject(id: id, title: p["title"] as? String ?? id, count: p["count"] as? Int ?? chats.count, chats: chats)
    }
    for p in v.projects { if let line = v.summary?.projects.first(where: { statusFold($0.project) == statusFold(p.title) })?.text { v.lines[p.id] = line } }
    return v
}

/// → of a Durum row (client.js `statusInsert`; test/fixtures/status-insert.json is the table of both): the text that goes
/// into the message field. An item of yours gives the hand-over sentence (sent, Damon takes the item), with its workspace when assigned; an item of Damon, a
/// task and a project give their data, one field per line, in the UI language, without ids. `span`: a time span as text.
enum StatusRow { case item(StatusItem, overdue: Bool), task(StatusTask, outage: String?), project(StatusProject, line: String?) }
func statusInsert(_ row: StatusRow, now: Date, span: (TimeInterval) -> String, bundle: Bundle = uiStrings) -> String {
    let one = { (s: String) in s.split(whereSeparator: \.isWhitespace).joined(separator: " ") } // one field, one line
    switch row {
    case let .item(i, overdue):
        if i.owner != "agent" {
            let validScope = i.projectId.map { $0.range(of: #"\A[A-Za-z0-9_-]{1,128}\z"#, options: .regularExpression) != nil }
                ?? (i.text.range(of: #"\A\[[A-Za-z0-9_-]+\][\s\uFEFF]"#, options: .regularExpression) == nil)
            guard validScope, !i.text.isEmpty,
                  i.text.range(of: #"\A[\s\uFEFF]|[\s\uFEFF]\z|[\p{Cc}\u2028\u2029]"#, options: .regularExpression) == nil else {
                return String(localized: "status.insert.item", defaultValue: "To-do: \(one(i.text))", bundle: bundle)
            }
            let scope = i.projectId.map { "[\($0)] " } ?? ""
            return String(localized: "todos.handoverMessage", defaultValue: "Do this for me:", bundle: bundle) + " " + scope + i.text
        }
        var lines = [String(localized: "status.insert.item", defaultValue: "To-do: \(one(i.text))", bundle: bundle),
                     String(localized: "status.insert.owner", defaultValue: "Who does it: \(assistantName)", bundle: bundle)]
        if let x = i.waiting {
            let state = ([String(localized: "todos.waiting", defaultValue: "Waiting for you", bundle: bundle), span(now.timeIntervalSince(x.since))]
                + (overdue ? [String(localized: "todos.overdue", defaultValue: "Overdue", bundle: bundle)] : [])).joined(separator: " · ")
            lines += [String(localized: "status.insert.state", defaultValue: "State: \(state)", bundle: bundle),
                      String(localized: "status.insert.reason", defaultValue: "Reason: \(one(x.reason))", bundle: bundle)]
        }
        return lines.joined(separator: "\n")
    case let .task(t, outage):
        // The Mac names a task without a label by its chat id: no title line then.
        var lines = t.title.isEmpty || t.title == t.id ? [] : [String(localized: "status.insert.task", defaultValue: "Task: \(one(t.title))", bundle: bundle)]
        let state = statusTaskState(t.state, bundle: bundle) + " · " + span((t.ended ?? now).timeIntervalSince(t.started))
        lines.append(String(localized: "status.insert.state", defaultValue: "State: \(state)", bundle: bundle))
        if let r = t.result, !r.isEmpty { lines.append(String(localized: "status.insert.result", defaultValue: "Result: \(one(r))", bundle: bundle)) }
        if let o = outage { lines.append(String(localized: "status.outageRow", defaultValue: "Continued after the outage · \(o)", bundle: bundle)) }
        return lines.joined(separator: "\n")
    case let .project(p, line):
        return [String(localized: "status.insert.project", defaultValue: "Project: \(one(p.title))", bundle: bundle),
                line.map { String(localized: "status.insert.summary", defaultValue: "Summary: \(one($0))", bundle: bundle) }
                    ?? String(localized: "status.projectChats", defaultValue: "\(p.count) chats changed", bundle: bundle)].joined(separator: "\n")
    }
}
/// A task state's name (the web panel's status.task.<state>).
func statusTaskState(_ s: String, bundle: Bundle = uiStrings) -> String {
    switch s {
    case "running": return String(localized: "status.task.running", defaultValue: "Working", bundle: bundle)
    case "waiting": return String(localized: "status.task.waiting", defaultValue: "Waiting for you", bundle: bundle)
    case "done": return String(localized: "status.task.done", defaultValue: "Done", bundle: bundle)
    case "failed": return String(localized: "status.task.failed", defaultValue: "Failed", bundle: bundle)
    default: return String(localized: "status.task.stopped", defaultValue: "Stopped", bundle: bundle)
    }
}
/// client.js `draftTodo`: the text after the draft, on a new line when the draft has text and no line break at its end.
func appendLine(_ draft: String, _ text: String) -> String { draft + (draft.isEmpty || draft.hasSuffix("\n") ? "" : "\n") + text }

// MARK: - Damon card stack (Composer Plus `statusCards`)

/// client.js CARD_MARKS and `cardMark`: a mark at the start of an item's text puts it in a card group ("Onay:", "Sorun:",
/// "Senden:"; the English marks too). An item with a mark and no text after it, or without a mark, has no kind.
private let cardMarks: [(kind: String, re: NSRegularExpression)] = [
    ("onay", try! NSRegularExpression(pattern: #"^(?:onay|approval)\s*:\s*"#, options: .caseInsensitive)),
    ("sorun", try! NSRegularExpression(pattern: #"^(?:sorun|problem)\s*:\s*"#, options: .caseInsensitive)),
    ("senden", try! NSRegularExpression(pattern: #"^(?:senden|for you)\s*:\s*"#, options: .caseInsensitive))]
func cardMark(_ text: String) -> (kind: String?, title: String) {
    let ns = text as NSString
    for (kind, re) in cardMarks {
        if let m = re.firstMatch(in: text, range: NSRange(location: 0, length: ns.length)), ns.length > m.range.length { return (kind, ns.substring(from: m.range.length)) }
    }
    return (nil, text)
}
/// client.js `liveApproval`: an approval text that names a live target (the LIVE label): Auto review's live words without
/// its not-live phrases ("canlı değil", "yalnız yerel").
/// A text that says "canlı değil" (any case, also "canli degil") is never live, also when it names a deploy (client.js
/// `foldLive`: ğ folds to g too).
func liveApproval(_ text: String) -> Bool {
    let f = text.precomposedStringWithCanonicalMapping.lowercased(with: Locale(identifier: "tr")).replacingOccurrences(of: "ı", with: "i").replacingOccurrences(of: "ş", with: "s").replacingOccurrences(of: "ğ", with: "g")
    return !hits(notLiveRE, f) && hits(approvalLiveWord, approvalScopeOff.stringByReplacingMatches(in: f, range: NSRange(location: 0, length: (f as NSString).length), withTemplate: " "))
}
private let notLiveRE = try! NSRegularExpression(pattern: #"canli\p{L}*\s+degil"#)
/// One card of the deck: a topic (an item of the to-do list, a task of the day, or both with the same text).
struct StatusCard: Identifiable {
    let group: String, key: String, n: Int, title: String, mark: String?
    let item: StatusItem?, task: StatusTask?
    let since: Date, seenKey: String?, overdue: Bool, fresh: Bool
    var id: String { "\(group)|\(n)" }
}
struct StatusApproval { let items: [StatusItem]; let since: Date? }
struct CardCounts: Equatable { var onay = 0, sorun = 0, senden = 0, suruyor = 0, bitti = 0, fresh = 0 }
struct StatusCards {
    var approval: StatusApproval?
    var groups: [String: [StatusCard]] = ["sorun": [], "senden": [], "suruyor": [], "bitti": []]
    var notes: [StatusItem] = []
    var counts = CardCounts()
    /// Every card of the stack, in its order (the Onay card has no `StatusCard`; it is `approval`).
    var all: [StatusCard] { cardGroups.flatMap { groups[$0] ?? [] } }
}
/// The stack's order after the Onay card.
let cardGroups = ["sorun", "senden", "suruyor", "bitti"]
/// client.js `statusCards` (test/fixtures/status-cards.json is the table of both): the Host's status answer as cards at
/// `now`, one card per topic. An item and a task with the same text (case, accents and spaces left out, after the mark) are
/// one card; the more urgent state wins (an error, then an item's wait, then the task's state). A task that waits for you
/// is a Sürüyor card, not a Senden card (Furkan, 2026-12-15: Damon relays its approval or question in the chat).
/// `approvals`: the count of `onay` sentences that the chat offers now; `seen`: the end keys that you hid with Seen;
/// `newSince`: the time that you last folded the Bitti group (a later end is new); `cal`: the phone's calendar (a Bitti
/// card goes when its day ends).
func statusCards(_ o: J, now: Date, approvals: Int = 0, seen: Set<String> = [], newSince: Date = Date(timeIntervalSince1970: 0), cal: Calendar = .current) -> StatusCards {
    let items = statusItems(o), tasks = statusTasks(o)
    let ms = { (d: Date) in (d.timeIntervalSince1970 * 1000).rounded() }
    let same = { (s: String) in statusFold(s).replacingOccurrences(of: "ı", with: "i").replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: jsTrim) }
    let stateGroup = { (t: StatusTask) in t.state == "failed" ? "sorun" : t.state == "running" || t.state == "waiting" ? "suruyor" : "bitti" }
    var out = StatusCards(); var onay: [StatusItem] = []; var used = Set<String>(); var n = 0
    let epoch = Date(timeIntervalSince1970: 0)
    func add(_ group: String, _ title: String, _ mark: String?, _ item: StatusItem?, _ task: StatusTask?) {
        let end = task.map { $0.ended ?? $0.started }
        let since: Date? = switch group {
        case "senden": item?.waiting?.since ?? (task?.state == "waiting" ? task?.started : (item?.created ?? task?.started))
        case "suruyor": task?.started ?? item?.created
        case "bitti": end
        default: item?.created ?? end
        }
        let seenKey = (task != nil && end != nil) ? "\(task!.id)|\(Int64(ms(end!)))" : nil
        // A Bitti card goes when the day ends or when you hid it (Seen, or × of a failed task). An item of the same topic
        // stays on the list, so it stays as its own card (client.js statusCards, review 1).
        let dayGone = group == "bitti" && end.map { !cal.isDate($0, inSameDayAs: now) } == true
        let hidden = (group == "bitti" || group == "sorun") && seenKey.map { seen.contains($0) } == true
        if dayGone || hidden {
            guard let item else { return }
            let alone: String? = mark == "sorun" ? "sorun" : item.waiting != nil || mark == "senden" ? "senden" : item.owner == "agent" ? "suruyor" : nil
            if let alone { add(alone, title, mark, item, nil) } else { out.notes.append(item) }
            return
        }
        let at = since ?? epoch
        out.groups[group, default: []].append(StatusCard(group: group, key: item?.id ?? task?.id ?? "", n: n, title: title, mark: mark, item: item, task: task, since: at, seenKey: seenKey,
            overdue: group == "senden" && since != nil && ms(now) - ms(at) >= todoOverdue * 1000, fresh: group == "bitti" && end.map { ms($0) > ms(newSince) } == true))
        n += 1
    }
    for item in items {
        let (kind, title) = cardMark(item.text)
        if kind == "onay" { onay.append(item); continue }
        let task = tasks.first { !used.contains($0.id) && same($0.title) == same(title) }
        if let task { used.insert(task.id) }
        let group: String? = kind == "sorun" || task?.state == "failed" ? "sorun"
            : item.waiting != nil || kind == "senden" ? "senden"
            : task != nil ? stateGroup(task!) : item.owner == "agent" ? "suruyor" : nil
        if let group { add(group, title, kind, item, task) } else { out.notes.append(item) }
    }
    for task in tasks where !used.contains(task.id) { add(stateGroup(task), task.title, nil, nil, task) }
    // Sorun: a live-system item first; Senden: overdue first, then the longest wait; the rest: newest first. `n` keeps the
    // list order of equal ones (Swift's sort is not stable).
    for g in cardGroups {
        out.groups[g]?.sort { a, b in
            let r: Double
            switch g {
            case "sorun": let x = (a.mark == "sorun" ? 0 : 1) - (b.mark == "sorun" ? 0 : 1); r = x != 0 ? Double(x) : ms(b.since) - ms(a.since)
            case "senden": let x = (b.overdue ? 1 : 0) - (a.overdue ? 1 : 0); r = x != 0 ? Double(x) : ms(a.since) - ms(b.since)
            default: r = ms(b.since) - ms(a.since)
            }
            return r != 0 ? r < 0 : a.n < b.n
        }
    }
    // The Onay card only with an Approve button (a sentence that the chat offers now), as client.js statusCards.
    out.approval = approvals == 0 ? nil : StatusApproval(items: onay, since: onay.map(\.created).min())
    out.counts = CardCounts(onay: out.approval == nil ? 0 : 1, sorun: out.groups["sorun"]!.count, senden: out.groups["senden"]!.count,
        suruyor: out.groups["suruyor"]!.count, bitti: out.groups["bitti"]!.count, fresh: out.groups["bitti"]!.filter(\.fresh).count)
    return out
}
/// One entry of the decision queue: the Onay card (key `onay`), the choice (`karar`) or a Senden card (`senden|<card key>`).
struct QueueEntry { let kind: String, key: String, live: Bool, card: StatusCard? }
private let queueKinds = ["onay", "karar", "senden"]
/// client.js `statusQueue` (test/fixtures/status-queue.json is the table of both): only what waits for you. `sentences`:
/// the chat's `onay` sentences now; `options`: the labels of the newest answer's option list; `later`: the keys that you
/// moved to the end with Later, in that order. Order: a live entry first, then onay, karar, senden, then the stack's order;
/// the `later` keys at the end. `n` keeps the input order of equal ranks (Swift's sort is not stable).
func statusQueue(_ cards: StatusCards, sentences: [String] = [], options: [String] = [], later: [String] = []) -> [QueueEntry] {
    var out: [QueueEntry] = []
    if let a = cards.approval { out.append(QueueEntry(kind: "onay", key: "onay", live: (sentences + a.items.map(\.text)).contains(where: liveApproval), card: nil)) }
    if !options.isEmpty { out.append(QueueEntry(kind: "karar", key: "karar", live: options.contains(where: liveApproval), card: nil)) }
    for card in cards.groups["senden"] ?? [] { out.append(QueueEntry(kind: "senden", key: "senden|\(card.key)", live: liveApproval(card.title), card: card)) }
    let rank = { (e: QueueEntry) -> Int in
        if let i = later.firstIndex(of: e.key) { return 100 + i }
        return (e.live ? 0 : 10) + (queueKinds.firstIndex(of: e.kind) ?? 0)
    }
    return out.enumerated().sorted { a, b in
        let x = rank(a.element), y = rank(b.element)
        return x != y ? x < y : a.offset < b.offset
    }.map(\.element)
}
