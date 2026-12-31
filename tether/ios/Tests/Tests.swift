import XCTest
import Combine
import SwiftUI
@testable import DSHMobile

/// Pure security / parsing checks. Network paths are covered by gateway/test.mjs.
final class CoreTests: XCTestCase {
    // Two independent self-signed EC P-256 certs (DER, base64) and the SHA-256 of cert A.
    let certA = Data(base64Encoded: "MIIBdzCCAR2gAwIBAgIUSSVfp+kxtdHDLK6tcQyZjQ569Q8wCgYIKoZIzj0EAwIwETEPMA0GA1UEAwwGdGVzdC1hMB4XDTI2MTAxMjE2NDgyMVoXDTM2MTAwOTE2NDgyMVowETEPMA0GA1UEAwwGdGVzdC1hMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEUroA7G5hlAh+PCsAhf0JZZdvXoxh7u2Ia1hJ0e+2QOGBUMvaWRJyaBg0/AVfa3oDsrgSHWsb4ElgS3C/XuUdXKNTMFEwHQYDVR0OBBYEFOpGE1RC/HB6N7RpYoI4x7QNfKH5MB8GA1UdIwQYMBaAFOpGE1RC/HB6N7RpYoI4x7QNfKH5MA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDSAAwRQIhAPIyLkYx+821n4SgJUC7L/I+4pjCZiGdbTVwUuoLS8vGAiAUM76g1Hzx8K+JZ9Z3h4j8NvtV90vkcGjK8RkmbOXfMg==")!
    let certB = Data(base64Encoded: "MIIBdjCCAR2gAwIBAgIUIYxKjXLFjnawkA4VLpfPhIREdkAwCgYIKoZIzj0EAwIwETEPMA0GA1UEAwwGdGVzdC1iMB4XDTI2MTAxMjE2NDgyMVoXDTM2MTAwOTE2NDgyMVowETEPMA0GA1UEAwwGdGVzdC1iMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE2WNtisygXWyLFI2yI+UqHTsVIVSFaxhryeWwLQu6qagmheIeW1lP4jkFwGJLsAIVO3p9J2IyY75p0B+iqsC62KNTMFEwHQYDVR0OBBYEFONYT9eNwNYC6SMfqncsusyO1GlGMB8GA1UdIwQYMBaAFONYT9eNwNYC6SMfqncsusyO1GlGMA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDRwAwRAIgUEXjM7izs86bBX3B269/AU9qpGJfQEUC9WYClcD8Fx0CIHHTLxOfGhiI+ts2+AhkkVuGLe+1h/PNwd+RUUU41hbi")!
    let fpA = "c669bc9676f7b7d4b0da00fbbebc96305a4cbca9e25f24a2b4e444ef125ebe74"

    func testPinAcceptsOwnCertificate() {
        XCTAssertEqual(sha256Hex(certA), fpA)
        XCTAssertTrue(pinMatches(der: certA, fp: fpA))
        let colons = stride(from: 0, to: 64, by: 2).map { i in fpA.dropFirst(i).prefix(2).uppercased() }.joined(separator: ":")
        XCTAssertTrue(pinMatches(der: certA, fp: colons))
    }

    func testPinRejectsOtherCertificate_MITM() {
        XCTAssertFalse(pinMatches(der: certB, fp: fpA))
        XCTAssertFalse(pinMatches(der: certA, fp: sha256Hex(certB)))
        XCTAssertFalse(pinMatches(der: certA, fp: ""))
        XCTAssertFalse(pinMatches(der: certA, fp: String(fpA.dropLast())))
    }

    func testLANOnly() {
        XCTAssertEqual(cleanTitle("  Fix login \n"), "Fix login")
        XCTAssertNil(cleanTitle(" \n\t "))
        // office Wi‑Fi with a tailnet address must not say "same Wi‑Fi" only
        XCTAssertTrue(lostHint(onWiFi: true, hasTailnet: true).contains("Tailscale"))
        XCTAssertTrue(lostHint(onWiFi: false, hasTailnet: false).contains("Install Tailscale"))
        XCTAssertFalse(lostHint(onWiFi: true, hasTailnet: false).contains("Tailscale"))
        // Tailscale: never the bare tailscale:// (that is Tailscale's tailnet-lock signing link); run the bundled Shortcut
        let sc = URLComponents(url: tailscaleShortcutURL(), resolvingAgainstBaseURL: false)!
        XCTAssertEqual(sc.scheme, "shortcuts"); XCTAssertEqual(sc.queryItems?.first { $0.name == "name" }?.value, "Tether Tailscale")
        XCTAssertEqual(sc.queryItems?.first { $0.name == "x-success" }?.value, "tether://tailscale/ok")
        XCTAssertEqual(sc.queryItems?.first { $0.name == "x-error" }?.value, "tether://tailscale/error")
        XCTAssertNotNil(Bundle(for: Client.self).url(forResource: tsShortcutName, withExtension: "shortcut"), "signed shortcut bundled")
        // a VPN coming up shows as a new utun; other interfaces don't count
        XCTAssertEqual(vpnTunnels(["en0", "pdp_ip0", "utun0", "utun3", "ipsec1", "lo0"]), ["utun0", "utun3", "ipsec1"])
        XCTAssertNotEqual(vpnTunnels(["pdp_ip0", "utun0"]), vpnTunnels(["pdp_ip0", "utun0", "utun4"]))
        // auto-run only off Wi‑Fi, with a tailnet address, a proven Shortcut, and once per outage
        XCTAssertTrue(shouldAutoTailscale(onWiFi: false, hasTailnet: true, auto: true, ready: true, tried: false))
        XCTAssertFalse(shouldAutoTailscale(onWiFi: true, hasTailnet: true, auto: true, ready: true, tried: false))
        XCTAssertFalse(shouldAutoTailscale(onWiFi: false, hasTailnet: true, auto: true, ready: true, tried: true))
        XCTAssertFalse(shouldAutoTailscale(onWiFi: false, hasTailnet: true, auto: true, ready: false, tried: false))
        XCTAssertFalse(shouldAutoTailscale(onWiFi: false, hasTailnet: false, auto: true, ready: true, tried: false))
        XCTAssertFalse(shouldAutoTailscale(onWiFi: false, hasTailnet: true, auto: false, ready: true, tried: false))
        // the Tailscale button: off Wi‑Fi always; on Wi‑Fi (office Wi‑Fi, home Mac) when the Mac has a tailnet address
        XCTAssertTrue(offersTailscale(onWiFi: false, hasTailnet: true))
        XCTAssertTrue(offersTailscale(onWiFi: false, hasTailnet: false))
        XCTAssertTrue(offersTailscale(onWiFi: true, hasTailnet: true))
        XCTAssertFalse(offersTailscale(onWiFi: true, hasTailnet: false))
        // a fallback address gets 5 s; the last one keeps the system time-out
        XCTAssertEqual(requestTimeout(last: false), 5)
        XCTAssertNil(requestTimeout(last: true))
        // the route that answered last is kept for the next launch; a probe runs only when nothing is saved
        XCTAssertEqual(Client.savedRoute(Client.routeValue(.tailscale)), .tailscale)
        XCTAssertEqual(Client.savedRoute(Client.routeValue(.lan)), .lan)
        XCTAssertNil(Client.savedRoute(Client.routeValue(nil)))
        XCTAssertNil(Client.savedRoute("garbage"))
        // the model chip: the model before its effort, short
        XCTAssertEqual(shortModel("qwen4-heretic-iq2m · xhigh"), "qwen4-heretic…")
        XCTAssertEqual(shortModel("gpt-5"), "gpt-5")
        XCTAssertNil(shortModel(""))
        XCTAssertNil(shortModel(nil))
        // a hung first connect gets the hint; a fresh one and a live link stay quiet
        XCTAssertFalse(showsLostHint(.connecting, slow: false))
        XCTAssertTrue(showsLostHint(.connecting, slow: true))
        XCTAssertFalse(showsLostHint(.connected, slow: true))
        XCTAssertTrue(showsLostHint(.reconnecting, slow: false))
        // the middle tab: Damon only when the Mac has the Assistant route (unknown keeps it, no flicker on open)
        XCTAssertTrue(Client.assistantTabAvailable(plusKnown: false, plus: []))
        XCTAssertTrue(Client.assistantTabAvailable(plusKnown: true, plus: ["assistant"]))
        XCTAssertFalse(Client.assistantTabAvailable(plusKnown: true, plus: []))
        // the top wait pill only on a live link: while it connects, the screen already says it
        XCTAssertTrue(waitPillShown(true, .connected))
        XCTAssertFalse(waitPillShown(true, .connecting))
        XCTAssertFalse(waitPillShown(true, .reconnecting))
        XCTAssertFalse(waitPillShown(false, .connected))
        for ok in ["10.0.0.1", "172.16.4.2", "172.31.255.255", "192.168.1.44", "169.254.10.3"] { XCTAssertTrue(isLANv4(ok), ok) }
        for bad in ["8.8.8.8", "172.32.0.1", "192.169.0.1", "127.0.0.1", "0.0.0.0", "10.0.0", "10.0.0.256", "evil.com", "10.0.0.1.nip.io", "::1", " 10.0.0.1", "１0.0.0.1"] {
            XCTAssertFalse(isLANv4(bad), bad)
        }
        // Bonjour over the USB cable resolves to 169.254.x, where the gateway never listens
        XCTAssertTrue(bonjourHost("192.168.1.44"))
        XCTAssertFalse(bonjourHost("169.254.61.172"))
        XCTAssertFalse(bonjourHost("8.8.8.8"))
    }

    func testInboxSplice() {
        // the live sequence DSH emitted for: run a turn, queue a 2nd prompt, edit it, turn consumes it
        var inbox: [String: [J]] = [:]
        applySplice(&inbox, ["target": "next-turn", "start": 0, "inserted": [["id": "a"]]])
        applySplice(&inbox, ["target": "next-turn", "start": 0, "removedCount": 1, "inserted": [J]()])
        applySplice(&inbox, ["target": "next-turn", "start": 0, "inserted": [["id": "b", "content": "x"]]])
        applySplice(&inbox, ["target": "next-turn", "start": 0, "removedCount": 1, "inserted": [["id": "b", "content": "y"]], "outcome": "canceled"])
        XCTAssertEqual(inbox["next-turn"]?.map { $0["content"] as? String }, ["y"])
        applySplice(&inbox, ["target": "next-turn", "start": 0, "removedCount": 1, "inserted": [J]()])
        XCTAssertEqual(inbox["next-turn"]?.count, 0)
        // a removal for an item before the snapshot window must not crash
        applySplice(&inbox, ["target": "next-step", "start": 3, "removedCount": 2, "inserted": [J]()])
        XCTAssertEqual(inbox["next-step"]?.count, 0)
    }

    func testInvite() {
        let good = #"{"v":1,"host":"192.168.1.44","port":19390,"fp":"C6:69:BC:96:76:F7:B7:D4:B0:DA:00:FB:BE:BC:96:30:5A:4C:BC:A9:E2:5F:24:A2:B4:E4:44:EF:12:5E:BE:74","code":"123456"}"#
        let i = parseInvite(good)
        XCTAssertEqual(i?.fp, fpA)
        XCTAssertEqual(i?.port, 19390)
        XCTAssertNil(parseInvite(good.replacingOccurrences(of: "192.168.1.44", with: "93.184.216.34")), "public IP")
        XCTAssertNil(parseInvite(good.replacingOccurrences(of: #""v":1"#, with: #""v":2"#)), "version")
        XCTAssertNil(parseInvite(good.replacingOccurrences(of: "C6:69", with: "ZZ:69")), "bad fp")
        XCTAssertNil(parseInvite(good.replacingOccurrences(of: "19390", with: "70000")), "port")
        XCTAssertNil(parseInvite("not json"))
        XCTAssertNil(i?.ts, "old QR without ts still parses")
        let ts = good.replacingOccurrences(of: #""code""#, with: #""ts":"100.90.0.7","code""#)
        XCTAssertEqual(parseInvite(ts)?.ts, "100.90.0.7")
        XCTAssertNil(parseInvite(ts.replacingOccurrences(of: "100.90.0.7", with: "8.8.8.8")), "public ts")
    }

    /// The Mac's QR is now a tether:// link (the Camera app opens it in Tether). Same checks as the JSON text.
    func testPairLink() {
        let fp = "c669bc9676f7b7d4b0da00fbbebc96305a4cbca9e25f24a2b4e444ef125ebe74"
        let link = "tether://pair?v=1&host=192.168.1.44&port=19390&fp=\(fp)&code=ab-_12&mac=Ofis%20Mac%E2%80%99i%20%26%20co&ts=100.90.0.7"
        let i = parseInvite(link)
        XCTAssertEqual(i, Invite(v: 1, host: "192.168.1.44", port: 19390, fp: fp, code: "ab-_12", ts: "100.90.0.7", mac: "Ofis Mac’i & co"))
        XCTAssertEqual(parseInvite("  " + link + "\n"), i, "pasted with spaces")
        XCTAssertEqual(parseInvite(#"{"v":1,"host":"192.168.1.44","port":19390,"fp":"\#(fp)","code":"ab-_12","ts":"100.90.0.7","mac":"Ofis Mac’i & co"}"#), i, "old JSON text: same invite")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "192.168.1.44", with: "93.184.216.34")), "public IP")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "v=1", with: "v=2")), "version")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "&code=ab-_12", with: "")), "no code")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "ts=100.90.0.7", with: "ts=8.8.8.8")), "public ts")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "tether://pair", with: "tether://tailscale")), "other tether link")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "tether://", with: "https://")), "web link")
        XCTAssertNil(parseInvite("https://example.com"), "any other QR")
        XCTAssertEqual(parseInvite(link.replacingOccurrences(of: "%20", with: "+"))?.mac, "Ofis Mac’i & co", "'+' for a space (form encoding)")
        XCTAssertEqual(parseInvite(link.replacingOccurrences(of: "mac=Ofis%20Mac%E2%80%99i%20%26%20co", with: "mac=C%2B%2B%20Box"))?.mac, "C++ Box", "a real plus")
        XCTAssertNil(parseInvite(link.replacingOccurrences(of: "port=19390", with: "port=x")), "bad port")
    }

    /// A new pairing replaces the entry for the same Mac with an old certificate, so that entry stops its reconnect loop.
    func testReplacedBy() {
        let p = { (fp: String, host: String, mac: String?) in Pairing(host: host, port: 19390, fp: fp, token: "t", deviceId: "d", name: "n", expiresAt: "", mac: mac) }
        let list = [p("old", "192.168.2.63", "Furkan MacBook Pro"), p("other", "192.168.2.70", "Studio"), p("legacy", "192.168.2.63", nil), p("samehost", "192.168.2.63", "Another Mac")]
        XCTAssertEqual(replacedBy(list, p("new", "192.168.2.63", "Furkan MacBook Pro")), ["old", "legacy"], "same address: same name or no name")
        XCTAssertEqual(replacedBy(list, p("other", "192.168.9.9", "Studio")), ["other"], "same certificate at a new address")
        XCTAssertEqual(replacedBy(list, p("x", "192.168.2.80", "Furkan MacBook Pro")), [], "another address: a second Mac with the same name stays")
        XCTAssertEqual(pairFailText(status: 403, error: "pairing expired"), "Nobody clicked Approve on the Mac in time. Scan the code again.")
        XCTAssertNotEqual(pairFailText(status: 403, error: "pairing denied"), pairFailText(status: 403, error: "invalid or expired pairing code"))
        XCTAssertTrue(PairPhase.waiting("M", until: .now).busy); XCTAssertTrue(PairPhase.done("M").busy); XCTAssertFalse(PairPhase.failed("x").busy); XCTAssertFalse(PairPhase.idle.busy)
    }

    /// The pair screen shows the user's own name for a Mac this iPhone knows, also when the Mac has a new certificate.
    func testKnownAlias() {
        let fp = String(repeating: "ab", count: 32)
        var old = Pairing(host: "192.168.2.63", port: 19390, fp: "old", token: "t", deviceId: "d", name: "n", expiresAt: "", mac: "Furkan MacBook Pro")
        let inv = Invite(v: 1, host: "192.168.2.63", port: 19390, fp: fp, code: "c", mac: "Furkan MacBook Pro")
        XCTAssertNil(knownAlias([old], inv), "no name of the user's own: the Mac's name shows")
        old.label = "Office"
        XCTAssertEqual(knownAlias([old], inv), "Office", "same Mac, new certificate")
        XCTAssertNil(knownAlias([old], Invite(v: 1, host: "192.168.2.63", port: 19390, fp: fp, code: "c", mac: "Another Mac")), "another Mac at that address")
        XCTAssertNil(knownAlias([old], Invite(v: 1, host: "192.168.2.70", port: 19390, fp: fp, code: "c", mac: "Furkan MacBook Pro")), "a second Mac with the same name")
        XCTAssertEqual(old.title, "Office")
    }

    func testTailnet() {
        for ok in ["100.64.0.1", "100.127.255.255", "mac.tail1.ts.net"] { XCTAssertTrue(isTailnet(ok), ok) }
        for bad in ["100.63.0.1", "100.128.0.1", "MAC.ts.net", "evil.com", "ts.net.evil.com", ".ts.net", "8.8.8.8", "192.168.1.2", "a b.ts.net"] {
            XCTAssertFalse(isTailnet(bad), bad)
        }
        let old = #"{"host":"192.168.1.44","port":19390,"fp":"x","token":"t","deviceId":"d","name":"n","expiresAt":""}"#
        XCTAssertNotNil(try? JSONDecoder().decode(Pairing.self, from: Data(old.utf8)), "Keychain pairing from before Tailscale")
        XCTAssertEqual(try? JSONDecoder().decode(Pairing.self, from: Data(old.utf8)).title, "192.168.1.44", "one-Mac pairing has no name: the address")
    }

    func testManyMacs() {
        let p = { (fp: String, mac: String?) in Pairing(host: "192.168.1.\(fp.count)", port: 19390, fp: fp, token: "t-" + fp, deviceId: "d", name: "n", expiresAt: "", mac: mac) }
        // No limit: every new certificate is one more Mac, in pairing order.
        var list: [Pairing] = []
        for i in 0..<12 { list = upserted(list, p("fp\(i)", "Mac \(i)")) }
        XCTAssertEqual(list.map(\.fp), (0..<12).map { "fp\($0)" })
        // Pairing the same Mac again replaces it in place (new token) and keeps the user's label.
        list[3].label = "Office"
        list = upserted(list, p("fp3", "Mac 3 renamed"))
        XCTAssertEqual(list.count, 12); XCTAssertEqual(list[3].token, "t-fp3"); XCTAssertEqual(list[3].title, "Office"); XCTAssertEqual(list[3].mac, "Mac 3 renamed")
        XCTAssertEqual(list[4].title, "Mac 4", "no label: the name the Mac reports")
        // After unpairing, the next Mac in the list goes on screen; the last one falls back to the one before it.
        XCTAssertEqual(nextActive(list, removed: "fp3"), "fp4")
        XCTAssertEqual(nextActive(list, removed: "fp11"), "fp10")
        XCTAssertNil(nextActive([p("only", nil)], removed: "only"))
        // The Mac picker: two Macs → one tap goes to the other one; one Mac or three and more → the menu.
        XCTAssertEqual(otherMac([p("a1", nil), p("b22", nil)], active: "a1")?.fp, "b22")
        XCTAssertEqual(otherMac([p("a1", nil), p("b22", nil)], active: "b22")?.fp, "a1")
        XCTAssertNil(otherMac([p("a1", nil)], active: "a1"), "one Mac: the menu (Add a Mac…)")
        XCTAssertNil(otherMac(Array(list.prefix(3)), active: "fp0"), "three Macs: the menu")
        XCTAssertNil(otherMac([p("a1", nil), p("b22", nil)], active: nil), "no Mac on screen: the menu")
        // Per-Mac keys: the first (migrated) Mac keeps the old key; others get their own; no Mac = old key.
        XCTAssertEqual(macKey("finished", "fp0", legacy: "fp0"), "finished")
        XCTAssertEqual(macKey("finished", nil, legacy: "fp0"), "finished")
        XCTAssertNotEqual(macKey("finished", "aaaaaaaaaaaaaaaa1", legacy: nil), macKey("finished", "bbbbbbbbbbbbbbbb1", legacy: nil))
        XCTAssertEqual(macKey("drafts", "0123456789abcdef0123", legacy: nil), "drafts.0123456789abcdef")
        // Names: trimmed, no control characters, at most 64, blank = none.
        XCTAssertEqual(macLabel("  Studio \n"), "Studio"); XCTAssertNil(macLabel("  \n")); XCTAssertEqual(macLabel("A\u{7}B"), "AB")
        XCTAssertEqual(macLabel(String(repeating: "x", count: 90))?.count, 64)
        // A QR from a gateway with a name carries it; an old QR still parses without one.
        let qr = #"{"v":1,"host":"192.168.1.44","port":19390,"fp":"C6:69:BC:96:76:F7:B7:D4:B0:DA:00:FB:BE:BC:96:30:5A:4C:BC:A9:E2:5F:24:A2:B4:E4:44:EF:12:5E:BE:74","code":"123456","mac":" Studio "}"#
        XCTAssertEqual(parseInvite(qr)?.mac, "Studio")
    }

    @MainActor func testSwitchMacClearsScreen() {
        let c = Client()
        let saved = c.pairings
        defer { c.pairings = saved } // the Keychain item belongs to the real app
        c.pairings = [Pairing(host: "192.168.1.2", port: 19390, fp: "a1", token: "ta", deviceId: "d", name: "n", expiresAt: "", mac: "A"),
                      Pairing(host: "192.168.1.3", port: 19390, fp: "b2", token: "tb", deviceId: "d", name: "n", expiresAt: "", mac: "B")]
        c.activeFp = "a1"
        c.open("x"); c.transcript = [Line(kind: .user, text: "hi")]
        XCTAssertEqual(c.pairing?.token, "ta")
        c.switchMac("b2")
        XCTAssertEqual(c.activeFp, "b2"); XCTAssertEqual(c.pairing?.token, "tb", "requests now use B's token")
        XCTAssertNil(c.current); XCTAssertTrue(c.transcript.isEmpty); XCTAssertTrue(c.path.isEmpty, "nothing of A stays on screen")
        // A write through `pairing` changes only the active Mac.
        c.pairing?.ts = "100.90.0.7"
        XCTAssertEqual(c.pairings.first { $0.fp == "b2" }?.ts, "100.90.0.7"); XCTAssertNil(c.pairings.first { $0.fp == "a1" }?.ts)
        // Unpair a Mac that is not on screen: the screen stays on B.
        c.forget(fp: "a1")
        XCTAssertEqual(c.pairings.map(\.fp), ["b2"]); XCTAssertEqual(c.activeFp, "b2")
        // Unpair the last Mac: no Mac on screen (the pair screen shows).
        c.forget()
        XCTAssertTrue(c.pairings.isEmpty); XCTAssertNil(c.pairing)
    }

    func testMarkdownBlocks() {
        let b = mdBlocks("Intro **bold**\n```swift\nlet x = 1\n```\nAfter")
        XCTAssertEqual(b.map(\.code), [false, true, false])
        XCTAssertEqual(b[1].text, "let x = 1")
        XCTAssertEqual(b[1].lang, "swift")
        XCTAssertEqual(mdBlocks("```\nx\n```")[0].lang, "")
        XCTAssertEqual(b[2].text, "After")
        XCTAssertEqual(mdBlocks("plain").count, 1)
        XCTAssertEqual(mdLine("## Plan"), .heading(2, "Plan"))
        XCTAssertEqual(mdLine("#hashtag"), .text("#hashtag"))
        XCTAssertEqual(mdLine("  - item **b**"), .bullet(1, "item **b**"))
        XCTAssertEqual(mdLine("12. step"), .number(0, "12", "step"))
        XCTAssertEqual(mdLine("2024. yılı"), .text("2024. yılı"))
        XCTAssertEqual(mdLine("> note"), .quote("note"))
        XCTAssertEqual(mdLine("---"), .rule)
        XCTAssertEqual(mdLine("   "), .blank)
        XCTAssertEqual(mdLine("-5 degrees"), .text("-5 degrees"))
        XCTAssertEqual(tableRow("| a | b |"), ["a", "b"])
        XCTAssertEqual(tableRow("|---|:-:|"), [])
        XCTAssertNil(tableRow("plain"))
        XCTAssertEqual(tableRow("| a \\| b | c |"), ["a | b", "c"])
        XCTAssertEqual(mdParts("- one\n  more\n  - two\n\nplain"), [.line("- one more"), .line("  - two"), .line(""), .line("plain")])
        XCTAssertEqual(mdParts("x\n| a | b |\n|---|---|\n| 1 | 2 |\ny"), [.line("x"), .table([["a", "b"], ["1", "2"]]), .line("y")])
    }

    func testContentAndQuestions() {
        XCTAssertEqual(contentText([["type": "text", "text": "a"], ["type": "image"], ["type": "other"]]), "a\n🖼")
        let q = Question.parse(["questions": [["id": "q1", "question": "Which?", "multiSelect": true, "options": [["label": "A"], ["label": "B", "description": "b"]]], ["question": "no id"]]])
        XCTAssertEqual(q.count, 1)
        XCTAssertEqual(q[0].options.map(\.label), ["A", "B"])
        XCTAssertTrue(q[0].multi)
        XCTAssertNil(q[0].approve)
        let plan = Question.parse(["questions": [["id": "p", "question": "Plan?", "intent": ["kind": "plan-review", "approve": "Approve plan"]]]])
        XCTAssertEqual(plan[0].approve, "Approve plan")
    }

    @MainActor func testApplyHidesInjectedContextAndShowsModel() {
        let c = Client()
        c.apply(["type": "user/message", "data": ["source": ["kind": "runtime-context"], "content": [["type": "text", "text": "sys"]]]])
        c.apply(["type": "user/message", "data": ["source": ["kind": "user"], "content": [["type": "text", "text": "Selam"]]]])
        c.apply(["type": "request/header", "data": ["header": ["config": ["model": "deepseek-flash", "reasoningEffort": "high"]]]])
        XCTAssertEqual(c.transcript.map(\.text), ["Selam"])
        XCTAssertEqual(c.model, "deepseek-flash · high")
    }

    @MainActor func testAttachments() throws {
        let c = Client.promptContent("hi", images: [Data([1])], receipts: ["r1"])
        XCTAssertEqual(c.map { $0["type"] as? String }, ["text", "image", "file"])
        XCTAssertEqual(c[2]["receiptId"] as? String, "r1")
        XCTAssertTrue(Client.promptContent("", images: [], receipts: []).isEmpty)
        XCTAssertEqual(contentText([["type": "text", "text": "a"], ["type": "file", "attachment": ["name": "x.pdf"]]]), "a\n📎 x.pdf")
        let withImg: [J] = [["type": "image", "attachment": ["attachmentId": "a1"]], ["type": "text", "text": "x"]]
        XCTAssertEqual(imageIds(withImg), ["a1"])
        XCTAssertEqual(contentText(withImg, imageMarker: false), "x")
        XCTAssertTrue(contentText(withImg).contains("🖼"))
        let dir = FileManager.default.temporaryDirectory
        let small = dir.appendingPathComponent("a.txt"), big = dir.appendingPathComponent("big.bin")
        try Data("ok".utf8).write(to: small)
        try Data(count: Attachment.maxBytes + 1).write(to: big)
        XCTAssertEqual(Attachment.maxBytes, 50 << 20, "dsh 0.2.2's own image limit")
        XCTAssertEqual(try Attachment.load(small).name, "a.txt")
        XCTAssertThrowsError(try Attachment.load(big))
    }

    /// A long technical message from the Mac becomes a short toast; a corrupt stored session gets one plain sentence.
    func testToastText() {
        XCTAssertEqual(toastText("  short message  "), "short message")
        let corrupt = "stored session \"session-x\" is corrupt: corrupt Zstandard session log; header frame failed validation (raw log: /Users/x/.dsh/sessions/session-x/session.v4.jsonl.zstd)"
        XCTAssertEqual(toastText(corrupt), String(localized: "A saved chat couldn't be read. Open it again; if it stays broken, tell Damon."))
        let long = String(repeating: "a", count: 300)
        XCTAssertEqual(toastText(long).count, 141, "140 characters and the ellipsis")
        XCTAssertTrue(toastText(long).hasSuffix("…"))
    }

    /// The Damon chat's lines are kept for one transcript version: a streaming token redraws the chat without a scan.
    func testDamonLinesCache() {
        let cache = DamonLinesCache()
        let u = Line(kind: .user, text: "selam"), a = Line(kind: .assistant, text: "Merhaba.")
        XCTAssertEqual(cache.lines([u, a], version: 1, messagesOnly: false, chatShown: true).map(\.text), ["selam", "Merhaba."])
        XCTAssertEqual(cache.lines([u, a], version: 1, messagesOnly: false, chatShown: false).map(\.text), ["Merhaba."], "the cards only: a new key")
        XCTAssertEqual(cache.lines([u], version: 1, messagesOnly: false, chatShown: false).map(\.text), ["Merhaba."], "the same version is the same transcript: the kept answer")
        XCTAssertEqual(cache.lines([u], version: 2, messagesOnly: false, chatShown: false).map(\.text), [], "a new version recomputes")
    }

    /// Reject with note: the steer goes to the approval's own chat, trimmed and cut to the limit; nothing for an empty
    /// note, a question or an approval without a chat.
    @MainActor func testRejectNoteRequest() {
        let p = Prompt(id: "e1", event: "approval/request", agentId: "s1", request: ["toolName": "bash"])
        let r = Client.rejectNoteRequest(p, "  Move it instead.\n ")
        XCTAssertEqual(r?["sessionId"] as? String, "s1")
        XCTAssertEqual(r?["mode"] as? String, "steer")
        XCTAssertEqual((r?["content"] as? [J])?.count, 1)
        XCTAssertEqual((r?["content"] as? [J])?.first?["text"] as? String, "Move it instead.")
        XCTAssertNotNil(r?["requestId"] as? String)
        XCTAssertNil(Client.rejectNoteRequest(p, "  \n "), "an empty note sends nothing")
        XCTAssertNil(Client.rejectNoteRequest(Prompt(id: "q", event: "user-questions/request", agentId: "s1", request: [:]), "x"), "not for a question")
        XCTAssertNil(Client.rejectNoteRequest(Prompt(id: "e2", event: "approval/request", agentId: nil, request: [:]), "x"), "not without a chat")
        let long = Client.rejectNoteRequest(p, String(repeating: "x", count: Client.rejectNoteMax + 10))
        XCTAssertEqual(((long?["content"] as? [J])?.first?["text"] as? String)?.count, Client.rejectNoteMax)
    }

    /// Secret input: the open request of the waiting call from the Mac's answer; the answer bodies (Decline sends no value;
    /// nothing for an empty, too long or NUL value); the waiting call is the running chat's `request_secret` row without a
    /// result; one answer at a time.
    @MainActor func testSecretInput() async throws {
        let o: J = ["on": true, "asks": [["askId": "k9", "callId": "c9", "label": "Other"], ["askId": "k1", "callId": "c1", "label": "npm token", "purpose": "Publish."]]]
        let a = try XCTUnwrap(Client.secretAsk(o, sessionId: "S", callId: "c1"))
        XCTAssertEqual(a, Client.SecretAsk(sessionId: "S", askId: "k1", callId: "c1", label: "npm token", purpose: "Publish."))
        XCTAssertNil(Client.secretAsk(o, sessionId: "S", callId: "c2"), "another call's request does not show")
        XCTAssertNil(Client.secretAsk(["asks": [["callId": "c1"]]], sessionId: "S", callId: "c1"), "no askId")
        XCTAssertEqual(Client.secretBody(a, value: "tok") as NSDictionary?, ["sessionId": "S", "askId": "k1", "value": "tok"])
        XCTAssertEqual(Client.secretBody(a, value: nil) as NSDictionary?, ["sessionId": "S", "askId": "k1", "decline": true], "Decline sends no value")
        XCTAssertNil(Client.secretBody(a, value: ""))
        XCTAssertNil(Client.secretBody(a, value: "a\0b"))
        XCTAssertNil(Client.secretBody(a, value: String(repeating: "x", count: Client.secretMax + 1)))
        XCTAssertNotNil(Client.secretBody(a, value: String(repeating: "x", count: Client.secretMax)))
        let c = Client()
        c.current = "S"; c.path = ["S"]
        c.transcript = [Line(kind: .tool, text: "request_secret", callId: "c1", tool: "request_secret")]
        XCTAssertNil(c.secretWaiting, "not while the chat is idle")
        c.running = true
        XCTAssertEqual(c.secretWaiting, "c1")
        c.transcript[0].output = "The user saved it"
        XCTAssertNil(c.secretWaiting, "a call with a result does not wait")
        c.transcript.append(Line(kind: .tool, text: "bash", callId: "c2", tool: "bash"))
        XCTAssertNil(c.secretWaiting, "another tool does not wait for a secret")
        // One answer at a time: while one runs, a second returns at once without a call.
        c.secretBusy = true
        let sent = try await c.answerSecret(a, value: "tok")
        XCTAssertFalse(sent, "nothing goes while another answer runs"); XCTAssertTrue(c.secretBusy)
        // No Mac: the answer fails and the guard is free again.
        c.secretBusy = false
        do { try await c.answerSecret(a, value: "tok"); XCTFail("no Mac: the answer fails") } catch {}
        XCTAssertFalse(c.secretBusy)
        // Nothing to send: no call, no error.
        let empty = try await c.answerSecret(a, value: "")
        XCTAssertFalse(empty)
    }

    /// Quote in reply: the same quote rule as the Mac (`quoteText` in client.js) for a whole answer at the end of the field.
    @MainActor func testDiffNotes() {
        // The same line rule as the Mac's numberedRows.
        let rows = numberedPatch(["@@ -10,4 +10,5 @@ f()", " a", "-b", "+c", "+d", " e", "\\ No newline at end of file", "@@ -40 +41 @@", "-x"])
        XCTAssertEqual(rows.map { $0.old }, [nil, 10, 11, nil, nil, 12, nil, nil, 40])
        XCTAssertEqual(rows.map { $0.new }, [nil, 10, nil, 11, 12, 13, nil, nil, nil])
        let c = Client()
        XCTAssertFalse(c.addDiffNote("S", path: "a.js", row: rows[0], note: "x"), "not on a hunk header")
        XCTAssertFalse(c.addDiffNote("S", path: "a.js", row: rows[3], note: "  "), "an empty note")
        XCTAssertTrue(c.addDiffNote("S", path: "a.js", row: rows[3], note: " Use a constant. "))
        XCTAssertTrue(c.addDiffNote("S", path: "a.js", row: rows[8], note: "Why?"))
        XCTAssertEqual(diffNotesText(c.diffNotes["S"] ?? []), "`a.js:11`\n```diff\n+c\n```\nUse a constant.\n\n`a.js:40 (removed)`\n```diff\n-x\n```\nWhy?")
        XCTAssertEqual(diffNotesText([DiffNote(path: "r.md", side: "new", line: 1, text: "+```js", note: "n")]), "`r.md:1`\n````diff\n+```js\n````\nn", "a longer fence")
        for i in 0..<48 { c.addDiffNote("S", path: "a.js", row: rows[1], note: "n\(i)") }
        XCTAssertFalse(c.addDiffNote("S", path: "a.js", row: rows[1], note: "one more"), "at most 50")
        XCTAssertEqual(c.diffNotes["T"]?.count ?? 0, 0, "per chat")
    }
    func testSideBack() {
        // The same rule as the Mac's sideBackText: questions as quotes, then the answers; blank messages left out.
        XCTAssertEqual(sideBackText([["role": "user", "text": "Why?\n\nReally"], ["role": "assistant", "text": " Because. "], ["role": "user", "text": " "]]), "> Why?\n>\n> Really\n\nBecause.")
        XCTAssertEqual(sideBackText([]), "")
        let long = sideBackText([["role": "assistant", "text": String(repeating: "😀", count: sideBackMax + 3)]])
        XCTAssertEqual(long.unicodeScalars.count, sideBackMax); XCTAssertTrue(long.hasSuffix("…"))
        XCTAssertEqual(sideBackText([["role": "assistant", "text": String(repeating: "a", count: sideBackMax)]]).count, sideBackMax, "the limit itself is not cut")
        XCTAssertEqual(sideBackDraft("", "> q\n\nA"), "> q\n\nA\n\n")
        XCTAssertEqual(sideBackDraft("My note", "x"), "My note\n\nx\n\n")
        XCTAssertEqual(sideBackDraft("My note\n", "x"), "My note\n\nx\n\n")
        XCTAssertEqual(sideBackDraft("My note", ""), "My note")
    }
    func testQuoteDraft() {
        XCTAssertEqual(quoteDraft("", "Use pnpm."), "> Use pnpm.\n\n")
        XCTAssertEqual(quoteDraft("", "  a\r\n\r\nb\u{00a0}c  "), "> a\n>\n> b c\n\n", "CRLF, an empty line, NBSP, trim")
        XCTAssertEqual(quoteDraft("My note", "x"), "My note\n\n> x\n\n")
        XCTAssertEqual(quoteDraft("My note\n", "x"), "My note\n\n> x\n\n")
        XCTAssertEqual(quoteDraft("My note\n\n", "x"), "My note\n\n> x\n\n")
        XCTAssertEqual(quoteDraft("kept", " \n "), "kept", "a blank answer changes nothing")
        let long = quoteDraft("", String(repeating: "😀", count: quoteMax + 5))
        XCTAssertEqual(long.dropFirst(2).dropLast(2).unicodeScalars.count, quoteMax, "cut to quoteMax code points, as the Mac")
        XCTAssertTrue(long.hasSuffix("…\n\n"))
        XCTAssertEqual(quoteDraft("", String(repeating: "a", count: quoteMax)), "> " + String(repeating: "a", count: quoteMax) + "\n\n")
    }

    @MainActor func testOpenFromOtherTab() {
        let c = Client()
        c.tab = .settings
        c.open("x")
        XCTAssertEqual(c.tab, .sessions)
        XCTAssertEqual(c.path, ["x"])
        XCTAssertEqual(c.current, "x")
    }

    /// Damon's Mac switch: the other Mac goes on screen and the Damon tab shows (it opens that Mac's Damon chat when the
    /// Mac answers, or says that it is not connected). A Mac that is not paired, or the Mac on screen, changes nothing.
    @MainActor func testOpenDamonOnOtherMac() {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.open("damon-a1"); XCTAssertEqual(c.tab, .sessions)
        c.openDamon(on: "nope")
        XCTAssertEqual(c.activeFp, "a1"); XCTAssertEqual(c.path, ["damon-a1"], "a Mac that is not paired: nothing changes")
        c.openDamon(on: "a1")
        XCTAssertEqual(c.path, ["damon-a1"], "the Mac on screen: nothing changes")
        c.openDamon(on: "b2")
        XCTAssertEqual(c.activeFp, "b2"); XCTAssertEqual(c.pairing?.token, "tb")
        XCTAssertEqual(c.tab, .assistant, "stays in Damon"); XCTAssertTrue(c.path.isEmpty); XCTAssertNil(c.current, "nothing of A stays on screen")
        XCTAssertNotEqual(c.state, .connected, "the new Mac is not connected yet")
    }

    /// Improve prompt, Undo, a prediction and a sheet's text write the field while it has the focus: the field is made again
    /// (`put`), so it shows the new text (not a text that iOS keeps for a pending autocorrection) and keeps the focus.
    /// ponytail: only the sheet path (`draftPushed`, focus: true) runs here. The improve answer and Undo (focus: false, the
    /// focus kept from `focused`) need the Mac or a tap; tether-assistant-tab.test.mjs checks that they call `put`.
    @MainActor func testPutShowsNewText() throws {
        func field(_ v: UIView) -> UITextView? { if let t = v as? UITextView, t.isEditable { return t }; return v.subviews.lazy.compactMap(field).first }
        func spin(_ s: Double) { RunLoop.main.run(until: Date().addingTimeInterval(s)) }
        let c = Client(), sid = "put-test"
        defer { c.setDraft("", sid) }
        c.state = .connected; c.current = sid; c.setDraft("", sid)
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.rootViewController = UIHostingController(rootView: NavigationStack { ConversationView() }.environmentObject(c))
        w.makeKeyAndVisible(); spin(1)
        let old = try XCTUnwrap(field(w))
        old.becomeFirstResponder(); old.insertText("fix teh"); spin(0.5)
        XCTAssertEqual(c.draft(sid), "fix teh")
        c.setDraft("Fix the login bug", sid); c.draftPushed += 1; spin(1)
        // A busy simulator can take longer than 1 s to make the field and move the focus: wait for it, not a fixed sleep.
        let deadline = Date().addingTimeInterval(3)
        var made = field(w)
        while (made == nil || made === old) && Date() < deadline { spin(0.1); made = field(w) }
        let new = try XCTUnwrap(made)
        XCTAssertFalse(new === old, "the field is made again")
        XCTAssertEqual(new.text, "Fix the login bug", "the field shows the new text before Send")
        while !new.isFirstResponder && Date() < deadline { spin(0.1) }
        XCTAssertTrue(new.isFirstResponder, "the keyboard stays open")
        new.resignFirstResponder(); spin(0.3)
    }

    /// The tab bar: the Assistant has the slot of the old Agents tab, and Tether opens on it. A value that an older build
    /// could have saved (the Agents tab was 1) does not open a removed screen: the tab is not read from storage.
    @MainActor func testTabs() {
        XCTAssertEqual(Client.Tab.allCases, [.sessions, .assistant, .settings])
        let d = UserDefaults.standard
        for k in ["tab", "lastTab", "selectedTab"] { d.set("agents", forKey: k) }
        defer { for k in ["tab", "lastTab", "selectedTab"] { d.removeObject(forKey: k) } }
        XCTAssertEqual(Client().tab, .assistant, "a new start opens the Assistant, not a saved Agents tab")
        // After a pairing: testAdoptKeepsNotify.
    }

    @MainActor func testPrependHistoryKeepsLiveState() {
        // snapshot replay: a finished turn ends not-running; a trailing open turn stays running
        let s = Client()
        s.replaySnapshot([["type": "turn/start", "seq": 1, "data": J()], ["type": "turn/end", "seq": 2, "data": J()]])
        XCTAssertFalse(s.running)
        s.replaySnapshot([["type": "turn/start", "seq": 7, "time": 1_700_000_000_000, "data": J()]])
        XCTAssertTrue(s.running)
        XCTAssertEqual(s.turnStartedAt, Date(timeIntervalSince1970: 1_700_000_000)) // timer counts from DSH's start, not from opening the chat
        s.apply(["type": "turn/end", "data": J()])
        XCTAssertNil(s.turnStartedAt)

        let c = Client()
        c.replaySnapshot([["type": "user/message", "seq": 7, "data": ["content": "new"]]]); c.running = true; c.model = "deepseek-v4"
        c.prependHistory([
            ["type": "turn/start", "seq": 3, "data": J()],
            ["type": "user/message", "seq": 4, "data": ["content": "old"]],
            ["type": "request/context", "seq": 5, "data": ["model": "other"]],
            ["type": "turn/end", "seq": 6, "data": J()],
        ])
        XCTAssertEqual(c.transcript.map(\.text), ["old", "Completed", "new"], "an old finished turn gets its summary row")
        XCTAssertTrue(c.running)
        XCTAssertEqual(c.model, "deepseek-v4")
        let r = Client.pageRequest("s", through: 9, before: 3)["request"] as? J
        XCTAssertEqual(r?["beforeSeq"] as? Int, 3)
        XCTAssertEqual(r?["throughSeq"] as? Int, 9)
    }

    @MainActor func testForkIsARootChat() {
        // dsh's session/fork (Branch, Redo, Tether's Fork) lists parentSessionId without origin: a chat of its own.
        let fork = Sess(["sessionId": "f", "parentSessionId": "p", "cwd": "/p/acme", "projections": ["values": ["title": "Redo"]]])!
        XCTAssertNil(fork.parent)
        let kid = Sess(["sessionId": "k", "parentSessionId": "p", "origin": "subagent"])!
        XCTAssertEqual(kid.parent, "p")
        XCTAssertEqual(Sess(["sessionId": "k2", "projections": ["values": ["subagent": ["parentSessionId": "p"]]]])!.parent, "p")
        XCTAssertEqual(shownUnread(host: ["f", "k"], sessions: [fork, kid], open: nil), ["f"], "a fork gets its green dot")
    }

    @MainActor func testCreateRequestSendsWorkspaceOrFolder() {
        // DSH: "session.create accepts workspaceId or cwd, not both" (New session → Projects sent both).
        XCTAssertEqual(Client.createRequest(cwd: "/p/acme", workspaceId: "w1") as NSDictionary, ["workspaceId": "w1"])
        XCTAssertEqual(Client.createRequest(cwd: "/p/acme", workspaceId: nil) as NSDictionary, ["cwd": "/p/acme"])
        XCTAssertEqual(Client.createRequest(cwd: "", workspaceId: nil) as NSDictionary, [:])
        XCTAssertEqual(Client.createRequest(cwd: nil, workspaceId: nil) as NSDictionary, [:])
    }

    @MainActor func testQuickChatUsesTheMacDefaultWorkspace() {
        // Composer Plus `/plus/new-session-workspace`: its workspace opens Quick chat; anything else leaves DSH's choice.
        XCTAssertEqual(Client.defaultWorkspaceId(["workspaceId": "casual", "path": "/p/casual", "general": false]), "casual")
        XCTAssertNil(Client.defaultWorkspaceId(nil))
        XCTAssertNil(Client.defaultWorkspaceId([:]))
        XCTAssertNil(Client.defaultWorkspaceId(["workspaceId": ""]))
        XCTAssertNil(Client.defaultWorkspaceId(["workspaceId": 7]))
        XCTAssertEqual(Client.createRequest(cwd: nil, workspaceId: Client.defaultWorkspaceId(["workspaceId": "w1"])) as NSDictionary, ["workspaceId": "w1"])
    }

    /// Assistant: the Mac without the route (404) or with the feature off (409) says where to switch it on; any other
    /// failure keeps the Mac's reason.
    /// Assistant apart from chats: the Mac's assistant-status id (null or empty: none) and the button's mark of that chat.
    @MainActor func testAssistantStatusAndMark() {
        XCTAssertEqual(Client.assistantStatusId(["sessionId": "s-a"]), "s-a")
        XCTAssertNil(Client.assistantStatusId(["sessionId": NSNull()]), "Assistant off on the Mac")
        XCTAssertNil(Client.assistantStatusId(["sessionId": ""]))
        let a = Sess(["sessionId": "s-a", "updatedAt": 1])!, b = Sess(["sessionId": "s-b", "updatedAt": 2])!
        XCTAssertEqual(assistantMark("s-a", sessions: [a, b], busy: ["s-a"], waiting: [], finished: []), .running(1))
        XCTAssertEqual(assistantMark("s-a", sessions: [a, b], busy: ["s-a"], waiting: ["s-a"], finished: []), .waiting, "waiting wins")
        XCTAssertEqual(assistantMark("s-a", sessions: [a, b], busy: [], waiting: [], finished: ["s-a"]), .done)
        XCTAssertNil(assistantMark("s-a", sessions: [a, b], busy: ["s-b"], waiting: ["s-b"], finished: []), "another chat's state does not count")
        XCTAssertNil(assistantMark(nil, sessions: [a], busy: ["s-a"], waiting: [], finished: []))
    }
    /// Assistant messages only: your messages, its replies and errors stay; thinking, tools, results and turn rows go.
    func testBotLines() {
        let t = [Line(kind: .user, text: "hi"), Line(kind: .reasoning, text: "hmm"), Line(kind: .tool, text: "bash"), Line(kind: .result, text: "ok"),
                 Line(kind: .assistant, text: "hello"), Line(kind: .error, text: "HTTP 500"), Line(kind: .turn, text: "Completed")]
        XCTAssertEqual(botLines(t).map(\.kind), [.user, .assistant, .error])
        // A reply that is only `[quiet]` shows nothing (as on the Mac); a reply that says more stays.
        let quiet = [Line(kind: .user, text: "news"), Line(kind: .assistant, text: " [QUIET]\n"), Line(kind: .assistant, text: "[quiet]\nThe audit found 2 issues.")]
        XCTAssertEqual(botLines(quiet).map(\.text), ["news", "[quiet]\nThe audit found 2 issues."])
    }
    /// Assistant apart from chats: the list leaves the assistant chat out while the switch is on (its project then has no rows).
    @MainActor func testAssistantApartList() {
        let c = Client()
        let keep = c.assistantApart
        defer { c.assistantApart = keep }
        c.sessions = [Sess(["sessionId": "s-a", "updatedAt": 2])!, Sess(["sessionId": "s-b", "updatedAt": 1])!]
        c.setAssistantIdForTest("s-a")
        c.assistantApart = true
        XCTAssertEqual(Set(c.sessionGroups().flatMap(\.items).map(\.id)), ["s-a", "s-b"], "an older Mac (no assistant-status): the usual list")
        c.plus = ["assistant", "assistant-status"]
        XCTAssertEqual(c.sessionGroups().flatMap(\.items).map(\.id), ["s-b"])
        c.assistantApart = false
        XCTAssertEqual(Set(c.sessionGroups().flatMap(\.items).map(\.id)), ["s-a", "s-b"])
    }
    @MainActor func testAssistantError() {
        let off = Client.assistantError(Fail("Assistant is off", status: 409))
        XCTAssertTrue(off.contains("Composer Plus"))
        XCTAssertEqual(Client.assistantError(Fail("not found", status: 404)), off)
        XCTAssertEqual(Client.assistantError(Fail("the assistant chat is busy", status: 500)), "the assistant chat is busy")
    }

    /// Assistant onboarding: the empty screen of the chat that the Assistant button opened shows the assistant's welcome;
    /// another chat, no opened assistant chat, or a Mac without the Assistant route shows the usual starters.
    @MainActor func testAssistantWelcome() {
        XCTAssertTrue(Client.assistantWelcome(current: "a", assistant: "a", plus: ["assistant"]))
        XCTAssertFalse(Client.assistantWelcome(current: "b", assistant: "a", plus: ["assistant"]), "another chat")
        XCTAssertFalse(Client.assistantWelcome(current: "a", assistant: nil, plus: ["assistant"]), "the button did not open it")
        XCTAssertFalse(Client.assistantWelcome(current: nil, assistant: nil, plus: ["assistant"]), "no chat")
        XCTAssertFalse(Client.assistantWelcome(current: "a", assistant: "a", plus: []), "the Mac switched the Assistant off")
        let c = Client()
        XCTAssertNil(c.assistantId); XCTAssertFalse(c.showsAssistantWelcome)
    }

    /// Error review of 2026-11-27 (09:51; also 2026-11-16 and 2026-11-23): one assistant message [reasoning, text, text] with
    /// the same text twice showed the answer twice. The same text block right after itself (after trim) shows once; other
    /// texts stay. The Mac's client.js answerText (test/reply-cards.test.mjs).
    @MainActor func testRepeatedTextBlockShowsOnce() {
        let answer = "**Rapor hazır.** " + String(repeating: "Ayrıntı. ", count: 200)
        let c = Client()
        c.apply(["type": "assistant/message", "seq": 3, "data": ["message": ["content": [["type": "reasoning", "text": "hmm"], ["type": "text", "text": answer], ["type": "text", "text": answer]]]]])
        XCTAssertEqual(c.transcript.filter { $0.kind == .assistant }.map(\.text), [answer])
        // One table with the Mac (test/fixtures/repeated-text.json: client.js answerText, index.js onceText; review 4).
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/repeated-text.json")
        guard let data = try? Data(contentsOf: url), let cases = (try? JSONSerialization.jsonObject(with: data) as? J)?["cases"] as? [J] else { return XCTFail("repeated-text.json") }
        XCTAssertGreaterThanOrEqual(cases.count, 8)
        for t in cases {
            let blocks = (t["blocks"] as? [String] ?? []).map { b -> J in b == "think" ? ["type": "reasoning", "text": "hmm"] : ["type": "text", "text": b] }
            XCTAssertEqual(contentText(dropRepeatedText(blocks)), (t["kept"] as? [String] ?? []).joined(separator: "\n"), "\(t["blocks"] ?? "")")
        }
    }

    @MainActor func testReasoningSessionModelAndGroups() {
        let md = transcriptMarkdown([Line(kind: .user, text: "hi"), Line(kind: .tool, text: "ls"), Line(kind: .assistant, text: "hello")], title: "T")
        XCTAssertEqual(md, "# T\n\n## You\n\nhi\n\n## Assistant\n\nhello\n")
        // Export shape (as on the Mac): replies in a row join, an open fence is closed, empty rows and tools are left out.
        let two = transcriptMarkdown([Line(kind: .assistant, text: "a"), Line(kind: .tool, text: "ls"), Line(kind: .assistant, text: "```js\nx"), Line(kind: .user, text: "  ")], title: "  Login\n bug ")
        XCTAssertEqual(two, "# Login bug\n\n## Assistant\n\na\n\n```js\nx\n```\n")
        XCTAssertEqual(closeFences("~~~~\na\n~~~"), "~~~~\na\n~~~\n~~~~")
        XCTAssertEqual(closeFences("````md\n```js\ninner\n```\n````"), "````md\n```js\ninner\n```\n````")
        XCTAssertEqual(closeFences("``` a`b\ntext"), "``` a`b\ntext")
        XCTAssertEqual(closeFences("```\na\n``` x"), "```\na\n``` x\n```")
        XCTAssertEqual(laterChecklist([["title": "Dark mode", "summary": "A dark theme."], ["title": "Export", "summary": "Save as CSV.", "why": "x"]]), "- [ ] Dark mode — A dark theme.\n- [ ] Export — Save as CSV.\n")
        XCTAssertEqual(focusPresets.count, 6)
        // Open GitHub issue: only an https issue link of the Mac is a link.
        XCTAssertEqual(issueLink(["url": "https://github.com/acme/web/issues/42", "number": 42])?.number, 42)
        XCTAssertEqual(issueLink(["url": "https://github.com/acme/web/issues/42"])?.url.absoluteString, "https://github.com/acme/web/issues/42")
        XCTAssertEqual(issueLink(["url": "https://git.example.com:8443/acme/web/issues/3"])?.number, 3, "GitHub Enterprise with a port")
        for bad in ["javascript:alert(1)", "http://github.com/a/b/issues/1", "https://github.com/a/b/pull/1", "https://github.com/a/issues/1", "https://github.com/a/b/issues/1 x",
                    "https://github.com@evil.example/a/b/issues/1"] {
            XCTAssertNil(issueLink(["url": bad]), bad)
        }
        XCTAssertNil(issueLink(nil)); XCTAssertNil(issueLink("https://github.com/a/b/issues/1"))
        // Chats that changed this file: rows as the Mac answers them; a row without a chat id or seq is dropped.
        let fc = fileChatRows(["chats": [["sessionId": "s1", "seq": 9, "count": 2, "time": 1700000000000, "title": "T", "request": "Fix it"],
                                         ["sessionId": "s2", "seq": 4, "withdrawn": true], ["seq": 1], ["sessionId": "s3"]]])
        XCTAssertEqual(fc.map(\.id), ["s1#9", "s2#4"])
        XCTAssertEqual(fc[0].count, 2); XCTAssertEqual(fc[0].request, "Fix it"); XCTAssertEqual(fc[0].time?.timeIntervalSince1970, 1700000000)
        XCTAssertTrue(fc[1].withdrawn); XCTAssertNil(fc[1].time); XCTAssertEqual(fc[1].count, 1)
        XCTAssertTrue(fileChatRows([:]).isEmpty)
        // Find in chat: your messages and the answers, folded (case, accents, ı), counted per row; steps are not searched.
        let fu = Line(kind: .user, text: "Run NPM test, then npm test"), fa = Line(kind: .assistant, text: "Şeker: npm Test passed")
        let ft = Line(kind: .tool, text: "npm test"), fo = Line(kind: .assistant, text: "nothing here")
        let rows: [ChatRow] = [.line(fu), .steps([ft], live: false), .line(fo), .line(fa)]
        XCTAssertEqual(findRows(rows, query: "npm test").map(\.id), [fu.id, fa.id])
        XCTAssertEqual(findRows(rows, query: "npm test").map(\.count), [2, 1])
        XCTAssertEqual(findRows(rows, query: "seker").map(\.id), [fa.id])
        XCTAssertEqual(findRows(rows, query: "SIRT").count, 0)
        XCTAssertTrue(findRows(rows, query: "   ").isEmpty)
        XCTAssertEqual(findFold("İçİn ıI"), "icin ii")
        // Branch badge: the Mac's map; off on the Mac, a bad answer or an empty name = no badge.
        XCTAssertEqual(sessionBranches(["on": true, "branches": ["s1": "main", "s2": "", "s3": 7]]), ["s1": "main"])
        XCTAssertEqual(sessionBranches(["on": false, "branches": ["s1": "main"]]), [:])
        XCTAssertEqual(sessionBranches([:]), [:])
        // The row shows it only in "In one list": by project the chat is under its folder.
        XCTAssertEqual(rowBranch(["s1": "main"], "s1", oneList: true), "main")
        XCTAssertNil(rowBranch(["s1": "main"], "s1", oneList: false))
        XCTAssertNil(rowBranch(["s1": "main"], "s2", oneList: true))
        XCTAssertEqual(closeFences("```js\r\nx"), "```js\r\nx\n```", "CRLF lines")
        XCTAssertEqual(clampFocus(String(repeating: "x", count: 79) + "😀"), String(repeating: "x", count: 79), "an emoji past 80 UTF-16 units is not split")
        XCTAssertEqual(clampFocus(String(repeating: "x", count: 78) + "😀y"), String(repeating: "x", count: 78) + "😀")
        let calls = [Line(kind: .tool, text: "old", callId: "c1"), Line(kind: .tool, text: "rm -rf build", callId: "c2", args: "{}")]
        XCTAssertEqual(approvalCall(["callId": "c2"], in: calls)?.text, "rm -rf build")
        XCTAssertNil(approvalCall(["toolName": "bash"], in: calls))
        XCTAssertTrue(modelMatches("deepseek-v4 · high", "deepseek-v4"))
        XCTAssertTrue(modelMatches("deepseek-v4 · high", "deepseek-v4", "high"))
        XCTAssertFalse(modelMatches("deepseek-v4 · high", "deepseek-v4", "low"))
        XCTAssertFalse(modelMatches("deepseek-v4-pro", "deepseek-v4"))
        XCTAssertFalse(modelMatches(nil, "deepseek-v4"))
        let c = Client()
        c.apply(["type": "assistant/message", "data": ["message": ["content": [["type": "reasoning", "text": "hmm"], ["type": "text", "text": "Hi"]]]]])
        XCTAssertEqual(c.transcript.map(\.kind), [.reasoning, .assistant])
        // tool result folds into its call by callId; an orphan result still shows on its own
        c.apply(["type": "tool/call", "data": ["callId": "k1", "name": "read", "arguments": ["path": "a"]]])
        c.apply(["type": "tool/result", "data": ["message": ["toolCallId": "k1", "isError": true, "content": [["type": "text", "text": "nope"]]]]])
        c.apply(["type": "tool/result", "data": ["message": ["toolCallId": "zz", "content": [["type": "text", "text": "x"]]]]])
        XCTAssertEqual(c.transcript.map(\.kind), [.reasoning, .assistant, .tool, .result])
        XCTAssertEqual(c.transcript[2].output, "nope"); XCTAssertTrue(c.transcript[2].failed)
        let mk = { (id: String) in Sess(["sessionId": id, "cwd": "/p", "projections": ["values": ["title": id,
            "modelSelection": ["next": ["model": "m", "reasoningEffort": "max"]], "contextPressure": ["projectedTokens": 250, "contextWindow": 1000]]]])! }
        let a = mk("a"); XCTAssertEqual(a.model, "m · max"); XCTAssertEqual(a.context, 0.25)
        XCTAssertEqual(contextShare(["inputTokens": 100, "cacheReadTokens": 300, "cacheWriteTokens": 100], window: 1000), 0.5)
        XCTAssertEqual(toolSummary("bash", ["command": "ls -la", "timeout": 5]), "bash ls -la")
        XCTAssertEqual(toolSummary("x", ["n": 1]), "x {\"n\":1}")
        XCTAssertEqual(toolSummary("noargs", nil), "noargs")
        let u1 = Line(kind: .user, text: "a"), a1 = Line(kind: .assistant, text: "x"), u2 = Line(kind: .user, text: "b"), a2 = Line(kind: .assistant, text: "y")
        XCTAssertEqual(promptLine(before: a2.id, in: [u1, a1, u2, a2])?.text, "b")
        XCTAssertEqual(promptLine(before: a1.id, in: [u1, a1, u2, a2])?.text, "a")
        XCTAssertNil(promptLine(before: u1.id, in: [u1, a1]))
        let err = Line(kind: .error, text: "rate limited")
        XCTAssertEqual(retryPrompt(for: err.id, in: [u1, a1, u2, err])?.text, "b")
        XCTAssertNil(retryPrompt(for: err.id, in: [u1, err, u2]), "an error followed by a newer prompt is stale")
        XCTAssertNil(retryPrompt(for: a2.id, in: [u2, a2]), "only error rows offer retry")
        let t1 = Line(kind: .tool, text: "x"), t2 = Line(kind: .tool, text: "y")
        XCTAssertFalse(inCurrentTurn(t1.id, in: [u1, t1, u2, t2]))
        XCTAssertTrue(inCurrentTurn(t2.id, in: [u1, t1, u2, t2]))
        XCTAssertEqual(elapsedText(7), "7s")
        XCTAssertEqual(elapsedText(65), "1m 05s")
        XCTAssertEqual(elapsedText(3720), "1h 02m")
        XCTAssertEqual(compactCount(950), "950")
        XCTAssertEqual(compactCount(1_000), "1k")
        XCTAssertEqual(compactCount(1_234), "1.2k")
        XCTAssertEqual(compactCount(12_345), "12k")
        XCTAssertEqual(compactCount(1_260_000), "1.3M")
        XCTAssertEqual(usageText(["inputTokens": 12_345, "outputTokens": 800, "cacheReadTokens": 5]), "in 12k · out 800")
        XCTAssertEqual(usageDetail(["inputTokens": 12, "cacheReadTokens": 5, "reasoningTokens": 3]), "Input: 12\nCache read: 5\nReasoning: 3")
        XCTAssertEqual(contextShare(["inputTokens": 5000], window: 1000), 1)
        XCTAssertNil(contextShare(["inputTokens": 5], window: nil))
        XCTAssertTrue(contextHot(0.8)); XCTAssertFalse(contextHot(0.79)); XCTAssertFalse(contextHot(nil))
        c.apply(["type": "request/context", "data": ["model": "m", "contextWindow": 2000]]); XCTAssertEqual(c.contextWindow, 2000)
        XCTAssertNil(a.permission)
        XCTAssertEqual(Sess(["sessionId": "p", "projections": ["values": ["permissions": ["currentValue": "read-only"]]]])?.permission, "read-only")
        c.sessions = [a, mk("b"), mk("c"), mk("d")]
        c.onWorkspace(["type": "baseline", "value": ["items": [["workspaceId": "w", "path": "/p/proj", "sessionIds": ["b"]]], "pinnedSessionIds": ["c"], "archivedSessionIds": ["d"]]])
        XCTAssertEqual(c.sessionGroups().map(\.title), ["Pinned", "proj", "Ungrouped", "Archived"])
        XCTAssertTrue(groupFolded("", "Archived")); XCTAssertFalse(groupFolded("", "proj"))
        let f = toggledFold("", "proj"); XCTAssertTrue(groupFolded(f, "proj")); XCTAssertEqual(toggledFold(f, "proj"), "")
        XCTAssertFalse(groupFolded(toggledFold(f, "Archived"), "Archived")); XCTAssertEqual(groupIcon("Ungrouped"), "tray")
        // Collapse all projects: only open project groups count; the button hides when none is open (Pinned stays open).
        XCTAssertEqual(openProjects(c.sessionGroups(), folds: ""), ["proj", "Ungrouped"])
        XCTAssertEqual(openProjects(c.sessionGroups(), folds: "proj"), ["Ungrouped"])
        XCTAssertEqual(openProjects(c.sessionGroups(), folds: "proj\nUngrouped"), [], "Pinned and Archived do not count")
        let fs = [Sess(["sessionId": "1", "cwd": "/old", "updatedAt": 1_000])!, Sess(["sessionId": "2", "cwd": "/new", "updatedAt": 3_000])!,
                  Sess(["sessionId": "3", "cwd": "/old", "updatedAt": 2_000])!, Sess(["sessionId": "4", "cwd": "/p", "updatedAt": 4_000])!]
        XCTAssertEqual(recentFolders(fs, excluding: ["/p"]), ["/new", "/old"])
        // Next message prediction: only right after a finished turn.
        let te = { (seq: Int, type: String, kind: String?) -> J in ["seq": seq, "type": type, "data": kind.map { ["reason": ["kind": $0]] } ?? [:]] }
        XCTAssertEqual(predictAfter([te(1, "turn/start", nil), te(4, "turn/end", "completed")]), 4)
        XCTAssertNil(predictAfter([te(1, "turn/start", nil), te(4, "turn/end", "interrupted")]), "stopped: Continue instead")
        XCTAssertNil(predictAfter([te(4, "turn/end", "completed"), te(5, "turn/start", nil)]), "running")
        XCTAssertEqual(predictAfter([te(4, "turn/end", "completed"), ["seq": 5, "type": "user/message"]]), 4, "other events do not count")
        XCTAssertNil(predictAfter([]))
        // Complete while typing: the same rules as the Mac; typing along the guess keeps it.
        XCTAssertTrue(completable("Run")); XCTAssertFalse(completable(" Ru ")); XCTAssertFalse(completable("/plan add"))
        XCTAssertFalse(completable(String(repeating: "a", count: 4001)))
        XCTAssertEqual(completionRest(typed: "Run the", asked: "Run the", completion: " tests now"), " tests now")
        XCTAssertEqual(completionRest(typed: "Run the te", asked: "Run the", completion: " tests now"), "sts now")
        XCTAssertNil(completionRest(typed: "Run the x", asked: "Run the", completion: " tests now"), "typed off the guess")
        XCTAssertNil(completionRest(typed: "Run the tests now", asked: "Run the", completion: " tests now"), "all typed")
        XCTAssertNil(completionRest(typed: "Run", asked: "Run the", completion: " tests"), "text was deleted")
        // Improve prompt: the same rules as the Mac: some text, at most 8000 characters, not a slash command.
        XCTAssertTrue(improvable("fix login")); XCTAssertTrue(improvable("x")); XCTAssertFalse(improvable("  \n "))
        XCTAssertFalse(improvable("/plan add tests")); XCTAssertFalse(improvable(String(repeating: "a", count: 8001)))
        XCTAssertTrue(improvable(String(repeating: "a", count: 8000)))
        // The Mac counts UTF-16 units: 4001 emoji are 8002 units.
        XCTAssertFalse(improvable(String(repeating: "😀", count: 4001))); XCTAssertTrue(improvable(String(repeating: "😀", count: 4000)))
        // A /goal objective is the one command it takes; control words and an empty objective stay refused.
        XCTAssertTrue(improvable("/goal make the tests pass")); XCTAssertTrue(improvable("/GOAL edit ship the footer"))
        for refused in ["/goal", "/goal ", "/goal clear", "/goal edit", "/goal Pause", "/goals x", "/goalx y"] { XCTAssertFalse(improvable(refused), refused) }
        // Project search in a new chat: A–Z (numbers in natural order), every word, case and accents ignored.
        let ws = ["serit", "aiproxy", "Zeta", "ağaç-proje", "app10", "app2", "promes"].compactMap { Workspace(["workspaceId": $0, "path": "/p/\($0)", "title": $0]) }
        XCTAssertEqual(pickerProjects(ws, query: "").map(\.title), ["ağaç-proje", "aiproxy", "app2", "app10", "promes", "serit", "Zeta"])
        XCTAssertEqual(pickerProjects(ws, query: "PRO").map(\.title), ["ağaç-proje", "aiproxy", "promes"])
        XCTAssertEqual(pickerProjects(ws, query: "agac").map(\.title), ["ağaç-proje"])
        XCTAssertEqual(pickerProjects(ws, query: "p/ze").map(\.title), ["Zeta"], "the path matches too")
        XCTAssertTrue(searchHit("ILIK su", "ılık-su")); XCTAssertFalse(searchHit("x", "abc")); XCTAssertTrue(searchHit("  ", "abc"))
        XCTAssertEqual(macPath("  ~/code\n"), "~/code"); XCTAssertNil(macPath("code")); XCTAssertNil(macPath("  "))
        XCTAssertEqual(c.sessionGroups().map { $0.items.map(\.id) }, [["c"], ["b"], ["a"], ["d"]])
        XCTAssertEqual(c.sessionGroups(project: "w").map { $0.items.map(\.id) }, [["b"]])
        XCTAssertEqual(c.sessionGroups(project: "nope").count, 4)
        // In one list (dsh's Group by): no project groups, Pinned and Archived stay; the project filter still works.
        c.oneList = true
        XCTAssertEqual(c.sessionGroups().map(\.title), ["Pinned", "All sessions", "Archived"])
        XCTAssertEqual(c.sessionGroups()[0].items.map(\.id), ["c"]); XCTAssertEqual(c.sessionGroups()[2].items.map(\.id), ["d"])
        XCTAssertEqual(Set(c.sessionGroups()[1].items.map(\.id)), ["a", "b"], "the project chat and the ungrouped chat are in one list")
        XCTAssertEqual(c.sessionGroups(project: "w").map { $0.items.map(\.id) }, [["b"]])
        XCTAssertEqual(openProjects(c.sessionGroups(), folds: ""), [], "no projects: no Collapse all button")
        // the 2-hour filter keeps single chats here; the chats of this test have no time, so only the open one stays
        c.recentOnly = true; c.current = "a"
        XCTAssertEqual(c.sessionGroups().map { $0.items.map(\.id) }, [["c"], ["a"]], "Pinned always shows")
        c.recentOnly = false; c.current = nil
        c.oneList = false
        XCTAssertEqual(c.sessionGroups().map(\.title), ["Pinned", "proj", "Ungrouped", "Archived"])
        // newest first inside a group, sessions without a timestamp last
        let t = { (id: String, ms: Double?) in Sess(["sessionId": id, "updatedAt": ms as Any, "projections": ["values": ["title": id]]])! }
        c.sessions = [t("old", 1_000), t("none", nil), t("new", 2_000)]
        XCTAssertEqual(c.sessionGroups().last?.items.map(\.id), ["new", "old", "none"])
        XCTAssertEqual(c.titleMatches(" OL ").map(\.id), ["old"])
        XCTAssertTrue(c.titleMatches("  ").isEmpty)
        XCTAssertEqual(t("x", 1_500).updated, Date(timeIntervalSince1970: 1.5))
    }

    @MainActor func testTodos() {
        let c = Client()
        XCTAssertEqual(c.shownTodos, [])
        c.apply(["type": "todo/write", "data": ["todos": [["content": "a", "status": "completed"], ["content": "b", "status": "in_progress"]]]])
        XCTAssertEqual(c.shownTodos.map(\.status), ["completed", "in_progress"])
        let s = Sess(["sessionId": "t", "projections": ["values": ["todos": [["content": "x"]]]]])
        XCTAssertEqual(s?.todos, [Todo(content: "x", status: "pending")])
    }

    func testQuestions() {
        let row: J = ["callId": "c1", "questions": [["id": "q", "question": "?"]]]
        let w = parseQuestions(["val": ["active": [row, ["questions": []]]]], session: "s")
        XCTAssertEqual(w.map(\.id), ["c1"])
        XCTAssertEqual(w.first?.agentId, "s")
        XCTAssertEqual(w.first?.event, "userQuestions/answer")
        XCTAssertEqual(parseQuestions(["active": [row]], session: "s").count, 1)
        XCTAssertTrue(parseQuestions(nil, session: "s").isEmpty)
        XCTAssertEqual(Sess(["sessionId": "t", "projections": ["values": ["userQuestions": ["active": [row]]]]])?.questions.count, 1)
    }

    @MainActor func testDrafts() {
        let c = Client()
        c.setDraft("half typed", "draft-test")
        XCTAssertEqual(c.draft("draft-test"), "half typed")
        XCTAssertEqual(c.draft(nil), "")
        c.setDraft("", "draft-test")
        XCTAssertEqual(c.draft("draft-test"), "")
    }

    @MainActor func testSessionErrorShownOnceInOpenChat() {
        let c = Client()
        c.current = "s1"
        c.sessionError(["s1", "provider down"])
        c.sessionError(["s1", "provider down"])
        c.sessionError(["s1"]) // malformed
        XCTAssertEqual(c.transcript.filter { $0.kind == .error }.map(\.text), ["provider down"])
        c.sessionError(["other", "x"]) // other session: notification only
        XCTAssertEqual(c.transcript.count, 1)
    }

    /// A notification names the chat's project (as the Mac's push) and Turn finished shows the last reply of the turn.
    func testNotificationWords() {
        let spaces = [Workspace(["workspaceId": "w1", "path": "/u/dev/recipe-box", "title": "Recipes"])!, Workspace(["workspaceId": "w2", "path": "/u/dev/plain"])!]
        XCTAssertEqual(projectName("/u/dev/recipe-box", spaces), "Recipes")
        XCTAssertEqual(projectName("/u/dev/recipe-box/", spaces), "Recipes")
        XCTAssertEqual(projectName("/u/dev/plain", spaces), "plain")
        XCTAssertEqual(projectName("/u/dev/other", []), "other")
        XCTAssertEqual(projectName("/u/dev/recipe-box/.worktrees/feat-login", spaces), "recipe-box", "a branch folder: its repository")
        let t = [Line(kind: .user, text: "a"), Line(kind: .assistant, text: "old"), Line(kind: .user, text: "b"),
                 Line(kind: .assistant, text: "Looking."), Line(kind: .tool, text: "bash"), Line(kind: .assistant, text: "Fixed it."), Line(kind: .tool, text: "ls"), Line(kind: .turn, text: "Completed")]
        XCTAssertEqual(lastReply(t), "Fixed it.")
        XCTAssertEqual(lastReply(Array(t.prefix(3)) + [Line(kind: .tool, text: "bash")]), "", "no reply in this turn: not the old one")
    }

    /// A completed turn whose reply is empty or only `[quiet]` gives no Turn finished notification; any other reply, and a
    /// turn that failed, stopped or hit the token limit, do.
    func testQuietTurn() {
        for quiet in ["", "  \n", "[quiet]", "[QUIET]", "  [Quiet]\n"] {
            XCTAssertTrue(quietTurn(reply: quiet, reason: "completed"), quiet)
            for reason in ["error", "max-tokens", "aborted", "interrupted", nil] { XCTAssertFalse(quietTurn(reply: quiet, reason: reason), "\(quiet) \(reason ?? "nil")") }
        }
        for loud in ["Fixed it.", "[quiet]\nThe audit found 2 issues.", "Audit: [quiet]", "[quiet].", "quiet"] { XCTAssertFalse(quietTurn(reply: loud, reason: "completed"), loud) }
        let t = [Line(kind: .user, text: "note"), Line(kind: .assistant, text: " [quiet] "), Line(kind: .turn, text: "Completed")]
        XCTAssertTrue(quietTurn(reply: lastReply(t), reason: "completed"), "the check of the turn/end notification")
    }

    func testGoal() {
        XCTAssertNil(Goal(["objective": "no id"]))
        let g = Goal(["id": "g1", "revision": 3, "objective": "ship", "phase": "paused", "roundsStarted": 2, "maxGoalRounds": 10])
        XCTAssertEqual(g?.summary, "paused · 2/10")
        XCTAssertEqual(g?.paused, true)
        XCTAssertEqual(Goal(["id": "g", "revision": 1, "phase": "active"])?.summary, "active")
        let s = Sess(["sessionId": "t", "projections": ["values": ["goal": ["val": ["goal": ["id": "g", "revision": 1, "phase": "paused", "maxGoalRounds": 10], "roundsStarted": 2]]]]])
        XCTAssertEqual(s?.goal?.summary, "paused · 2/10")
        XCTAssertNil(Sess(["sessionId": "t"])?.goal)
    }

    func testZoomClamp() {
        // preset labels (kept here to share the CoreTests class)
        XCTAssertEqual(presetLabel("ptc"), "PTC")
        XCTAssertEqual(presetLabel("standard"), "Standard")
        XCTAssertEqual(presetLabel(""), "")
        XCTAssertEqual(permLabel("auto", "auto"), "Auto review (experimental)")
        XCTAssertEqual(permLabel("danger-full-access", nil), "Full access")
        XCTAssertEqual(permLabel("auto", "Smart"), "Smart")
        XCTAssertEqual(permLabel("custom", nil), "custom")
        let ps = [Preset(id: "standard", name: "Standard", broken: false, isDefault: true), Preset(id: "ptc", name: "PTC", broken: false)]
        XCTAssertNil(customPreset(nil, ps))
        XCTAssertNil(customPreset("standard", ps))
        XCTAssertEqual(customPreset("ptc", ps)?.name, "PTC")
        XCTAssertNil(customPreset("gone", ps))
        XCTAssertEqual(zoomClamp(0.3), 1)
        XCTAssertEqual(zoomClamp(2), 2)
        XCTAssertEqual(zoomClamp(9), 5)
    }

    /// Tether can't list shortcuts: only a run that comes back says Ready; an error keeps Shortcuts' reason.
    @MainActor func testTailscaleReturned() {
        let c = Client(), was = c.tsReady
        defer { c.tsReady = was }
        c.tailscaleReturned(URL(string: "tether://tailscale/error?errorMessage=The%20shortcut%20could%20not%20be%20found.%0A")!)
        XCTAssertFalse(c.tsReady); XCTAssertEqual(c.tsError, "The shortcut could not be found.")
        c.tailscaleReturned(URL(string: "tether://tailscale/error")!)
        XCTAssertEqual(c.tsError, "Shortcuts gave no reason.")
        c.tailscaleReturned(URL(string: "tether://tailscale/ok?result=")!)
        XCTAssertTrue(c.tsReady); XCTAssertNil(c.tsError)
        c.tailscaleReturned(URL(string: "tether://tailscale/cancel")!)
        XCTAssertTrue(c.tsReady, "cancel changes nothing")
    }

    /// Two test Macs, A ("a1", on screen) and B ("b2"), with no saved values. Call the result to remove the test keys and
    /// put back the real pairings (the Keychain item belongs to the real app).
    @MainActor private func twoMacs(_ c: Client) -> () -> Void {
        let d = UserDefaults.standard, saved = c.pairings, savedFp = c.activeFp
        let keys = ["a1", "b2", "a1new"].flatMap { fp in Client.perMacKeys.map { macKey($0, fp, legacy: nil) } }
        keys.forEach { d.removeObject(forKey: $0) }
        c.pairings = [Pairing(host: "192.168.1.2", port: 19390, fp: "a1", token: "ta", deviceId: "d", name: "n", expiresAt: "", mac: "A"),
                      Pairing(host: "192.168.1.3", port: 19390, fp: "b2", token: "tb", deviceId: "d", name: "n", expiresAt: "", mac: "B")]
        c.switchMac("a1", force: true)
        return { keys.forEach { d.removeObject(forKey: $0) }; c.pairings = saved; c.activeFp = savedFp }
    }

    /// Damon card read marks: the first view reads the older replies once, a tap reads one topic, Mark all reads all; each
    /// Mac keeps its own marks (saved, loaded again on a switch) and unpairing a Mac removes them.
    @MainActor func testReplyMarksPerMac() {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.startReplyMarks("damon", top: 10); c.startReplyMarks("damon", top: 50)
        XCTAssertEqual(c.replyMarks["damon"], ReplyMark(floor: 10, read: []), "the first view only")
        let cards = replyCardIDs(seq: 20, parts: 2) + [ReplyCardID(seq: 30, id: "30")]
        c.readReplies("damon", ["20:1"], cards: cards)
        XCTAssertEqual(c.replyMarks["damon"], ReplyMark(floor: 10, read: ["20:1"]))
        XCTAssertTrue(replyUnread(c.replyMarks["damon"], cards[0]), "the other topic stays New")
        c.switchMac("b2"); XCTAssertNil(c.replyMarks["damon"], "Mac B has its own marks")
        c.switchMac("a1"); XCTAssertEqual(c.replyMarks["damon"]?.read, ["20:1"], "Mac A's marks are kept")
        c.readAllReplies("damon", top: 30); XCTAssertEqual(c.replyMarks["damon"], ReplyMark(floor: 30, read: []))
        XCTAssertNotNil(UserDefaults.standard.data(forKey: macKey("replyRead", "a1", legacy: nil)))
        c.forget(fp: "a1"); XCTAssertNil(UserDefaults.standard.data(forKey: macKey("replyRead", "a1", legacy: nil)), "unpairing removes the marks")
    }

    /// Notifications: off by default and no iOS permission ask; switched on, it stays on (saved for the Mac on screen).
    @MainActor func testNotificationsSwitch() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        var asks = 0, allow = false
        c.askNotify = { asks += 1; return allow }
        let saved = { UserDefaults.standard.bool(forKey: macKey(Client.notifyKey, "a1", legacy: nil)) }
        XCTAssertFalse(c.notifyOn, "off by default"); XCTAssertEqual(asks, 0, "no permission ask before the user switches it on")
        let refused = await c.setNotify(true)
        XCTAssertFalse(refused); XCTAssertFalse(c.notifyOn, "iOS refused: it stays off"); XCTAssertTrue(c.notifyDenied)
        allow = true
        let on = await c.setNotify(true)
        XCTAssertTrue(on); XCTAssertTrue(c.notifyOn); XCTAssertFalse(c.notifyDenied); XCTAssertEqual(asks, 2)
        XCTAssertTrue(saved(), "saved for this Mac")
        await c.setNotify(false)
        XCTAssertFalse(c.notifyOn); XCTAssertEqual(asks, 2, "switching it off asks nothing")
        XCTAssertFalse(saved())
    }

    /// Notification hours: off by default (every hour); on, only inside From–To, also past midnight; saved for the Mac.
    @MainActor func testNotificationHours() async {
        let at = { (h: Int, m: Int) in Calendar.current.date(bySettingHour: h, minute: m, second: 0, of: .now)! }
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.askNotify = { true }
        XCTAssertFalse(c.notifyHours, "off by default")
        XCTAssertFalse(c.shouldNotify(at: at(12, 0)), "Send notifications off: nothing")
        await c.setNotify(true)
        XCTAssertTrue(c.shouldNotify(at: at(3, 0)), "hours off: every hour")
        c.notifyHours = true; c.notifyFrom = 9 * 60; c.notifyTo = 18 * 60
        XCTAssertFalse(c.shouldNotify(at: at(8, 59))); XCTAssertTrue(c.shouldNotify(at: at(9, 0)))
        XCTAssertTrue(c.shouldNotify(at: at(17, 59))); XCTAssertFalse(c.shouldNotify(at: at(18, 0)), "To is not inside")
        c.notifyFrom = 22 * 60; c.notifyTo = 7 * 60
        XCTAssertTrue(c.shouldNotify(at: at(23, 30))); XCTAssertTrue(c.shouldNotify(at: at(6, 59)), "past midnight")
        XCTAssertFalse(c.shouldNotify(at: at(12, 0)))
        c.notifyTo = 22 * 60
        XCTAssertTrue(c.shouldNotify(at: at(12, 0)), "the same time for both: all day")
        c.notifyTo = 7 * 60
        c.switchMac("b2"); c.switchMac("a1") // loadNotify reads the saved values back (init uses the same load)
        XCTAssertTrue(c.notifyHours); XCTAssertEqual(c.notifyFrom, 22 * 60); XCTAssertEqual(c.notifyTo, 7 * 60)
        XCTAssertFalse(c.shouldNotify(at: at(12, 0)), "the hours are saved")
        await c.setNotify(false)
        XCTAssertFalse(c.shouldNotify(at: at(23, 30)), "Send notifications off wins over the hours")
    }

    /// Each Mac has its own notification settings; a new Mac starts off; unpairing removes that Mac's settings.
    @MainActor func testNotificationsPerMac() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.askNotify = { true }
        let d = UserDefaults.standard, noon = Calendar.current.date(bySettingHour: 12, minute: 0, second: 0, of: .now)!
        XCTAssertFalse(c.notifyOn, "A: off by default")
        await c.setNotify(true); c.notifyHours = true; c.notifyFrom = 22 * 60; c.notifyTo = 7 * 60
        c.switchMac("b2")
        XCTAssertFalse(c.notifyOn, "B stays off"); XCTAssertFalse(c.notifyHours); XCTAssertEqual(c.notifyFrom, 8 * 60); XCTAssertEqual(c.notifyTo, 22 * 60)
        XCTAssertFalse(c.shouldNotify(at: noon), "B's settings apply while B is on screen")
        await c.setNotify(true)
        XCTAssertTrue(c.shouldNotify(at: noon), "B: on, every hour")
        c.switchMac("a1")
        XCTAssertTrue(c.notifyOn); XCTAssertTrue(c.notifyHours); XCTAssertEqual(c.notifyFrom, 22 * 60); XCTAssertEqual(c.notifyTo, 7 * 60)
        XCTAssertFalse(c.shouldNotify(at: noon), "A's hours apply on A, not B's")
        // Unpair B (not on screen): its settings leave this iPhone; A stays as it is.
        c.forget(fp: "b2")
        for k in Client.notifyKeys { XCTAssertNil(d.object(forKey: macKey(k, "b2", legacy: nil)), "B's \(k) is gone") }
        XCTAssertTrue(c.notifyOn)
        // Unpair the last Mac: no Mac on screen, everything off.
        c.forget()
        XCTAssertFalse(c.notifyOn); XCTAssertFalse(c.notifyHours); XCTAssertFalse(c.shouldNotify(at: noon))
        XCTAssertNil(d.object(forKey: macKey(Client.notifyKey, "a1", legacy: nil)))
    }

    /// Older builds kept one notification set for every Mac. It goes to each paired Mac once; the bare keys stay only for
    /// the migrated Mac. With no saved set every Mac is off, and a Mac paired later has no value (off).
    @MainActor func testNotifySplit() {
        let name = "tether-notify-split-test", d = UserDefaults(suiteName: name)!
        d.removePersistentDomain(forName: name)
        defer { d.removePersistentDomain(forName: name) }
        let k = { (key: String, fp: String) in macKey(key, fp, legacy: nil) }
        d.set(true, forKey: Client.notifyKey); d.set(true, forKey: Client.hoursKey); d.set(22 * 60, forKey: Client.fromKey); d.set(7 * 60, forKey: Client.toKey)
        Client.splitNotify(d, macs: ["a1", "b2"], legacy: nil)
        for fp in ["a1", "b2"] {
            XCTAssertTrue(d.bool(forKey: k(Client.notifyKey, fp))); XCTAssertTrue(d.bool(forKey: k(Client.hoursKey, fp)))
            XCTAssertEqual(d.object(forKey: k(Client.fromKey, fp)) as? Int, 22 * 60); XCTAssertEqual(d.object(forKey: k(Client.toKey, fp)) as? Int, 7 * 60)
        }
        for key in Client.notifyKeys { XCTAssertNil(d.object(forKey: key), "no migrated Mac: the bare \(key) goes") }
        XCTAssertTrue(d.bool(forKey: "notifyPerMac"))
        // It runs once: a later change of one Mac stays.
        d.set(false, forKey: k(Client.notifyKey, "a1")); d.set(true, forKey: Client.notifyKey)
        Client.splitNotify(d, macs: ["a1", "b2"], legacy: nil)
        XCTAssertFalse(d.bool(forKey: k(Client.notifyKey, "a1")), "the second run changes nothing")
        XCTAssertNil(d.object(forKey: k(Client.notifyKey, "c3")), "a Mac paired later: off")
        // The migrated Mac keeps the bare keys; the other Macs get a copy. A switch that is off is copied too.
        d.removePersistentDomain(forName: name)
        d.set(false, forKey: Client.notifyKey); d.set(9 * 60, forKey: Client.fromKey)
        Client.splitNotify(d, macs: ["old", "b2"], legacy: "old")
        XCTAssertEqual(macKey(Client.notifyKey, "old", legacy: "old"), Client.notifyKey)
        XCTAssertEqual(d.object(forKey: Client.notifyKey) as? Bool, false); XCTAssertEqual(d.object(forKey: Client.fromKey) as? Int, 9 * 60)
        XCTAssertEqual(d.object(forKey: k(Client.notifyKey, "b2")) as? Bool, false); XCTAssertEqual(d.object(forKey: k(Client.fromKey, "b2")) as? Int, 9 * 60)
        XCTAssertNil(d.object(forKey: k(Client.hoursKey, "b2")), "no saved hours: nothing to copy")
        // The migrated Mac was unpaired before: the bare keys go.
        d.removePersistentDomain(forName: name)
        d.set(true, forKey: Client.notifyKey)
        Client.splitNotify(d, macs: ["b2"], legacy: "old")
        XCTAssertTrue(d.bool(forKey: k(Client.notifyKey, "b2"))); XCTAssertNil(d.object(forKey: Client.notifyKey))
        // Nothing saved (never switched on): every Mac stays off.
        d.removePersistentDomain(forName: name)
        Client.splitNotify(d, macs: ["a1"], legacy: nil)
        XCTAssertNil(d.object(forKey: k(Client.notifyKey, "a1"))); XCTAssertTrue(d.bool(forKey: "notifyPerMac"))
    }

    /// The iOS ask runs while the user switches Macs: the answer goes to the Mac that asked, not to the Mac on screen.
    @MainActor func testNotifyAskWhileSwitching() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.askNotify = { await MainActor.run { c.switchMac("b2") }; return true }
        let ok = await c.setNotify(true)
        XCTAssertTrue(ok); XCTAssertEqual(c.activeFp, "b2")
        XCTAssertFalse(c.notifyOn, "B on screen stays off")
        XCTAssertNil(UserDefaults.standard.object(forKey: macKey(Client.notifyKey, "b2", legacy: nil)))
        c.switchMac("a1")
        XCTAssertTrue(c.notifyOn, "A asked: A is on")
    }

    /// Push (APNs): the Mac gets this Mac's switch, hours and the phone's time zone; off (or no token) tells it to stop.
    @MainActor func testPushBody() {
        let on = Client.pushBody(on: true, token: "ab", sandbox: true, hours: true, from: 22 * 60, to: 7 * 60, tz: "Europe/Istanbul")
        XCTAssertEqual(on["on"] as? Bool, true); XCTAssertEqual(on["token"] as? String, "ab"); XCTAssertEqual(on["sandbox"] as? Bool, true)
        XCTAssertEqual(on["hours"] as? [String: AnyHashable], ["from": 22 * 60, "to": 7 * 60, "tz": "Europe/Istanbul"])
        XCTAssertTrue(Client.pushBody(on: true, token: "ab", sandbox: false, hours: false, from: 0, to: 0, tz: "UTC")["hours"] is NSNull, "hours off: every hour")
        XCTAssertEqual(Client.pushBody(on: false, token: "ab", sandbox: true, hours: true, from: 1, to: 2, tz: "UTC") as NSDictionary, ["on": false])
        XCTAssertEqual(Client.pushBody(on: true, token: nil, sandbox: true, hours: false, from: 1, to: 2, tz: "UTC") as NSDictionary, ["on": false, "reason": "no device token from iOS yet"], "no token yet: no push, and the Mac page says why")
        XCTAssertEqual(Client.pushBody(on: true, token: nil, sandbox: true, hours: false, from: 1, to: 2, tz: "UTC", reason: "no valid aps-environment") as NSDictionary, ["on": false, "reason": "no valid aps-environment"], "iOS's reason goes to the Mac")
        XCTAssertEqual(Client.pushBody(on: false, token: nil, sandbox: true, hours: false, from: 1, to: 2, tz: "UTC", reason: "x") as NSDictionary, ["on": false], "switched off: no reason")
        // A new Client (or a Mac switch) does not push until that Mac's /me says it can.
        XCTAssertFalse(Client().pushOn)
        // Notifications only from Damon (on by default) and your name for the Mac go to the Mac (2026-11-24).
        let named = Client.pushBody(on: true, token: "ab", sandbox: true, damonOnly: false, mac: "ev", hours: false, from: 0, to: 0, tz: "UTC")
        XCTAssertEqual(named["damonOnly"] as? Bool, false); XCTAssertEqual(named["mac"] as? String, "ev")
        XCTAssertEqual(on["damonOnly"] as? Bool, true, "on by default"); XCTAssertNil(on["mac"], "no name of yours: the Mac's own name")
        // Reminders (on by default) goes to the Mac (2026-12-15).
        XCTAssertEqual(on["reminders"] as? Bool, true, "Reminders: on by default")
        XCTAssertEqual(Client.pushBody(on: true, token: "ab", sandbox: true, reminders: false, hours: false, from: 0, to: 0, tz: "UTC")["reminders"] as? Bool, false)
    }

    /// Reminders: on by default for each Mac, kept per Mac.
    @MainActor func testNotifyReminders() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        XCTAssertTrue(c.notifyReminders, "on by default")
        c.notifyReminders = false
        c.switchMac("b2")
        XCTAssertTrue(c.notifyReminders, "B: on by default")
        c.switchMac("a1")
        XCTAssertFalse(c.notifyReminders, "A keeps its own value")
    }

    /// Notifications only from Damon: on by default for each Mac, kept per Mac; it lets through Damon's chat and its
    /// subagents, and every chat while the Mac has no Damon chat.
    @MainActor func testNotifyDamonOnly() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo(); c.plus = []; c.setAssistantIdForTest(nil); c.sessions = [] }
        XCTAssertTrue(c.notifyDamonOnly, "on by default")
        XCTAssertTrue(c.damonAllows("w1"), "no Damon chat on this Mac: every chat")
        c.plus = ["assistant-status"]; c.setAssistantIdForTest("d1")
        c.sessions = [Sess(["sessionId": "d1"])!, Sess(["sessionId": "k1", "origin": "subagent", "parentSessionId": "d1"])!,
                      Sess(["sessionId": "k2", "origin": "subagent", "parentSessionId": "k1"])!, Sess(["sessionId": "w1", "parentSessionId": "d1"])!]
        XCTAssertTrue(c.damonAllows("d1")); XCTAssertTrue(c.damonAllows("k2"), "a subagent of Damon")
        XCTAssertFalse(c.damonAllows("w1"), "a branch chat"); XCTAssertFalse(c.damonAllows(nil), "a chat that is not known")
        c.notifyDamonOnly = false
        XCTAssertTrue(c.damonAllows("w1"), "switched off: every chat")
        c.switchMac("b2")
        XCTAssertTrue(c.notifyDamonOnly, "B: on by default")
        c.switchMac("a1")
        XCTAssertFalse(c.notifyDamonOnly, "A keeps its own value")
    }

    /// Settings → Notifications with Notifications only from Damon (screenshot for the owner; SHOT_DIR only).
    @MainActor func testNotifySettingsScreenshot() async throws {
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { throw XCTSkip("SHOT_DIR is not set") }
        let c = Client(), undo = twoMacs(c), strings = uiStrings
        defer { undo(); c.plus = []; c.setAssistantIdForTest(nil); c.macLang = nil; uiStrings = strings }
        c.askNotify = { true }
        c.pairings[0].label = "ev"
        c.macLang = "tr"; c.plus = ["assistant-status"]; c.setAssistantIdForTest("d1")
        await c.setNotify(true)
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        w.rootViewController = UIHostingController(rootView: SettingsView().environmentObject(c).environmentObject(AppLock()).environment(\.locale, Locale(identifier: "tr_TR")))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(1))
        // Scroll the Form so that the Notifications section is at the top: the first section whose first two rows are
        // switches (Send notifications, Notifications only from Damon; Tailscale's first row is a status line).
        func find<T: UIView>(_ v: UIView, _ t: T.Type) -> T? { (v as? T) ?? v.subviews.lazy.compactMap { find($0, t) }.first }
        let cv = try XCTUnwrap(find(w, UICollectionView.self))
        func hasSwitch(_ p: IndexPath) -> Bool {
            cv.scrollToItem(at: p, at: .top, animated: false); cv.layoutIfNeeded()
            return cv.cellForItem(at: p).flatMap { find($0, UISwitch.self) } != nil
        }
        let section = try XCTUnwrap((0..<cv.numberOfSections).first { s in cv.numberOfItems(inSection: s) >= 2 && hasSwitch(IndexPath(item: 0, section: s)) && hasSwitch(IndexPath(item: 1, section: s)) })
        cv.scrollToItem(at: IndexPath(item: 0, section: section), at: .top, animated: false)
        RunLoop.main.run(until: Date().addingTimeInterval(1))
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent("tether-ayarlar-bildirimler.png"))
    }

    /// The same Mac paired again with a new certificate: its notification settings go to the new pairing.
    @MainActor func testAdoptKeepsNotify() async {
        let c = Client(), undo = twoMacs(c)
        defer { undo() }
        c.askNotify = { true }
        await c.setNotify(true); c.notifyHours = true; c.notifyFrom = 21 * 60
        let p = Pairing(host: "192.168.1.2", port: 19390, fp: "a1new", token: "tn", deviceId: "d", name: "n", expiresAt: "", mac: "A")
        c.pairings = upserted(c.pairings, p)
        c.tab = .settings
        c.adopt(p)
        XCTAssertEqual(c.pairings.map(\.fp), ["b2", "a1new"]); XCTAssertEqual(c.activeFp, "a1new")
        XCTAssertEqual(c.tab, .assistant, "after a pairing, Tether opens on the Assistant")
        XCTAssertTrue(c.notifyOn); XCTAssertTrue(c.notifyHours); XCTAssertEqual(c.notifyFrom, 21 * 60)
        XCTAssertNil(UserDefaults.standard.object(forKey: macKey(Client.notifyKey, "a1", legacy: nil)), "the old certificate's keys go")
    }

    /// DSH desktop's chat shape: steps fold into one row; a finished turn folds to its summary and its answer.
    @MainActor func testChatRows() {
        let c = Client()
        c.apply(["type": "user/message", "data": ["content": "fix it"]])
        c.apply(["type": "turn/start", "time": 1_700_000_000_000, "data": J()])
        c.apply(["type": "assistant/message", "data": ["message": ["content": [["type": "reasoning", "text": "hmm"], ["type": "text", "text": "Looking."]]]]])
        c.apply(["type": "tool/call", "data": ["callId": "a", "name": "read", "arguments": ["path": "x"]]])
        c.apply(["type": "tool/call", "data": ["callId": "b", "name": "grep", "arguments": ["pattern": "y"]]])
        c.apply(["type": "tool/call", "data": ["callId": "d", "name": "read", "arguments": ["path": "z"]]])
        c.apply(["type": "assistant/message", "data": ["message": ["content": [["type": "text", "text": "Done."]]]]])
        c.apply(["type": "turn/end", "time": 1_700_000_065_000, "data": ["reason": ["kind": "completed"]]])
        let t = c.transcript
        XCTAssertEqual(t.last?.text, "Completed in 1m 5s")
        func shape(_ rows: [ChatRow]) -> [String] {
            rows.map { r in switch r {
                case .line(let l): l.text
                case .steps(let ls, let live): "steps \(ls.count)\(live ? " live" : "")"
                case .turn(let l, let f): "\(l.text)\(f ? " v" : "")"
            } }
        }
        XCTAssertEqual(shape(chatRows(t, open: [], running: false)), ["fix it", "Completed in 1m 5s v", "Done."], "folded: summary and answer only")
        XCTAssertEqual(shape(chatRows(t, open: [t.last!.id], running: false)), ["fix it", "Completed in 1m 5s v", "steps 1", "Looking.", "steps 3", "Done."])
        XCTAssertEqual(stepsTitle(Array(t[3...5]), live: false).title, "Read files and searched code", "most calls first")
        XCTAssertEqual(stepsTitle([t[2]], live: false).title, "Analysis completed")
        // the turn in flight: no summary yet, its last steps run
        let live = Array(t[0...5])
        XCTAssertEqual(shape(chatRows(live, open: [], running: true)), ["fix it", "steps 1", "Looking.", "steps 3 live"])
        // LiveTail draws no second live header when the chat's own last row is the running step group.
        XCTAssertTrue(hasLiveSteps(chatRows(live, open: [], running: true)))
        XCTAssertFalse(hasLiveSteps(chatRows(t, open: [], running: false)))
        XCTAssertFalse(hasLiveSteps([]))
        XCTAssertEqual(stepsTitle([Line(kind: .tool, text: "bash npm test", tool: "bash")], live: true).title, "Running commands · npm test")
        // a failed or stopped turn does not fold
        let stop = turnLine(reason: "interrupted", start: nil, end: nil)
        XCTAssertEqual(shape(chatRows(live + [stop], open: [], running: false)), ["fix it", "Stopped", "steps 1", "Looking.", "steps 3"])
        XCTAssertEqual(turnLine(reason: "completed", start: .now, end: nil).text, "Completed")
        XCTAssertEqual(stepKind("terminal_run"), "commands"); XCTAssertEqual(stepKind("subagent_fork"), "subagents"); XCTAssertEqual(stepKind("x"), "tools")
        let five = ["read", "grep", "edit", "bash", "web_search"].map { Line(kind: .tool, text: $0, tool: $0) }
        XCTAssertEqual(stepsTitle(five, live: false).title, "Read files, searched code, edited files, etc.")
    }

    /// Composer Plus features: the same rules as the plugin's desktop half (client.js / index.js).
    @MainActor func testComposerPlusRules() {
        // Turn rollback: the marker hides [min(sourceEventSeqs), marker]; a live marker draws the chat again.
        let ev: [J] = [
            ["type": "user/message", "seq": 1, "data": ["content": "one", "source": ["kind": "user"]]],
            ["type": "assistant/message", "seq": 2, "data": ["message": ["content": [["type": "text", "text": "A1"]]]]],
            ["type": "user/message", "seq": 3, "data": ["content": "two", "source": ["kind": "user"]]],
            ["type": "assistant/message", "seq": 4, "data": ["message": ["content": [["type": "text", "text": "A2"]]]]],
        ]
        let marker: J = ["type": "user/message", "seq": 5, "sourceEventSeqs": [4, 3], "data": ["content": [], "source": ["kind": rollbackSource]]]
        XCTAssertEqual(rollbackSpan(marker), 3...5); XCTAssertNil(rollbackSpan(ev[0]))
        XCTAssertEqual(withoutRolledBack(ev + [marker]).compactMap { $0["seq"] as? Int }, [1, 2])
        // dsh-rewind-plugin's marker withdraws too; dsh's /compact marker only hides old messages from the model: they stay.
        let rewind: J = ["type": "user/message", "seq": 5, "sourceEventSeqs": [3, 4], "data": ["content": [], "source": ["kind": "dsh-rewind"]]]
        let compact: J = ["type": "user/message", "seq": 6, "sourceEventSeqs": [1, 2], "data": ["content": [], "source": ["kind": "compact-checkpoint"]]]
        XCTAssertEqual(rollbackSpan(rewind), 3...5); XCTAssertNil(rollbackSpan(compact))
        XCTAssertEqual(withoutRolledBack(ev + [rewind, compact]).compactMap { $0["seq"] as? Int }, [1, 2, 6])
        let c = Client()
        c.replaySnapshot(ev)
        XCTAssertEqual(c.transcript.map(\.text), ["one", "A1", "two", "A2"]); XCTAssertEqual(c.transcript[2].seq, 3, "a user row keeps its seq")
        c.apply(marker)
        XCTAssertEqual(c.transcript.map(\.text), ["one", "A1"], "the withdrawn rows leave at once")
        // Damon: a message typed while a turn runs goes into that turn (dsh's steer; a `steering` row on the Mac). The phone
        // draws it as your message with its seq, also in the bot view, so it keeps Roll back (canRollBack).
        let steer = Client()
        steer.replaySnapshot([["type": "turn/start", "seq": 1, "data": J()], ["type": "user/message", "seq": 2, "data": ["content": "slow job", "source": ["kind": "user"]]],
                              ["type": "assistant/message", "seq": 3, "data": ["message": ["content": [["type": "text", "text": "working"]]]]],
                              ["type": "user/message", "seq": 4, "data": ["content": "steer note", "source": ["kind": "user"]]],
                              ["type": "turn/end", "seq": 6, "data": ["reason": ["kind": "completed"]]]])
        XCTAssertEqual(botLines(steer.transcript).filter { $0.kind == .user }.map(\.seq), [2, 4], "the steered message is your row with its seq")
        // A rolled-back chat opened later: the span hides both turn ends but not the first turn's start (seen live).
        let turns: [J] = [
            ["type": "turn/start", "seq": 4, "time": 1_700_000_000_000, "data": J()],
            ["type": "user/message", "seq": 8, "data": ["content": "one", "source": ["kind": "user"]]],
            ["type": "turn/end", "seq": 10, "data": ["reason": ["kind": "completed"]]],
            ["type": "turn/start", "seq": 11, "data": J()],
            ["type": "user/message", "seq": 12, "data": ["content": "two", "source": ["kind": "user"]]],
            ["type": "turn/end", "seq": 13, "data": ["reason": ["kind": "completed"]]],
            ["type": "user/message", "seq": 14, "sourceEventSeqs": [12, 8], "data": ["content": [], "source": ["kind": rollbackSource]]],
        ]
        let rolled = Client()
        rolled.replaySnapshot(turns)
        XCTAssertFalse(rolled.running, "a rolled-back chat that ended is not working")
        XCTAssertNil(rolled.turnStartedAt)
        XCTAssertNil(rolled.continueSeq)
        rolled.replaySnapshot(Array(turns.prefix(2)))
        XCTAssertTrue(rolled.running, "an open turn still runs")
        XCTAssertEqual(rolled.turnStartedAt, Date(timeIntervalSince1970: 1_700_000_000))
        // Continue: the newest turn decides; a completed turn needs nothing.
        let t = { (seq: Int, type: String, reason: String?) -> J in ["type": type, "seq": seq, "data": reason.map { ["reason": ["kind": $0]] } ?? J()] }
        XCTAssertNil(continueAfter([t(1, "turn/start", nil), t(2, "turn/end", "completed")]))
        XCTAssertEqual(continueAfter([t(1, "turn/start", nil), t(2, "turn/end", "interrupted")]), 2)
        XCTAssertEqual(continueAfter([t(1, "turn/end", "completed"), t(5, "turn/start", nil), t(6, "tool/call", nil)]), 5, "an open turn")
        XCTAssertNil(continueAfter([]))
        c.apply(t(6, "turn/start", nil)); c.apply(t(7, "turn/end", "error"))
        XCTAssertEqual(c.continueSeq, 7)
        // Copy session link: dsh-session: + base64url(JSON string), no padding (client.js sessionDeeplink).
        XCTAssertEqual(sessionLink("abc"), "dsh-session:ImFiYyI")
        XCTAssertEqual(sessionLink("a/b?"), "dsh-session:ImEvYj8i")
        // Plan mode: a pending switch flips the host value; the draft toggle adds or drops a leading /plan only.
        XCTAssertTrue(planOn(["active": true])); XCTAssertFalse(planOn(["active": true, "pending": true])); XCTAssertTrue(planOn(["active": false, "pending": true])); XCTAssertFalse(planOn(nil))
        XCTAssertEqual(planToggled("fix it"), "/plan fix it"); XCTAssertEqual(planToggled("/plan fix it"), "fix it")
        XCTAssertEqual(planToggled("/plan"), ""); XCTAssertEqual(planToggled("/planning x"), "/plan /planning x")
        // New branch: `/plan <message>` starts the branch chat in plan mode with the message; `/plan off` and others do not.
        XCTAssertEqual(planMessage("/plan  fix it "), "fix it"); XCTAssertEqual(planMessage("/plan"), ""); XCTAssertNil(planMessage("/plan off"))
        XCTAssertNil(planMessage("fix it")); XCTAssertNil(planMessage("/planning x")); XCTAssertEqual(planMessage("/plan\noff the list"), "off the list")
        // Queue reorder: texts move from the last row up; a row with an image cannot be crossed.
        let m = queueMove(["a", "b", "c"], from: 0, to: 2)!
        XCTAssertEqual(m.map(\.row), [2, 1, 0]); XCTAssertEqual(m.map(\.next), ["a", "c", "b"]); XCTAssertEqual(m.map(\.prev), ["c", "b", "a"])
        XCTAssertEqual(queueMove(["a", "b", "c"], from: 2, to: 1)!.map(\.next), ["b", "c"])
        XCTAssertNil(queueMove(["a", nil, "c"], from: 0, to: 2)); XCTAssertNil(queueMove(["a"], from: 0, to: 0))
        XCTAssertEqual(queueText(["content": [["type": "text", "text": "hi"]]]), "hi"); XCTAssertNil(queueText(["content": [["type": "image"]]]))
        // Project status: waiting wins, then an unseen finish, then running (with the count); subagents count for their parent.
        let s = { (id: String, run: Bool, parent: String?) in Sess(["sessionId": id, "running": run, "parentSessionId": parent as Any, "origin": "subagent"])! }
        let all = [s("a", false, nil), s("b", true, nil), s("k", true, "a"), s("d", false, nil)], busy = runningIds(all)
        XCTAssertEqual(projectMark(Array(all[0...1]), busy: busy, waiting: [], finished: []), .running(2))
        XCTAssertEqual(projectMark(Array(all[0...1]), busy: busy, waiting: [], finished: ["a"]), .done)
        XCTAssertEqual(projectMark(Array(all[0...1]), busy: busy, waiting: ["b"], finished: ["a"]), .waiting)
        XCTAssertNil(projectMark([all[3]], busy: busy, waiting: [], finished: []))
        // Order by status and the 2-hour filter.
        XCTAssertEqual([all[3], all[0], all[1]].sorted { statusRank($0, busy: busy, waiting: [], finished: ["d"]) < statusRank($1, busy: busy, waiting: [], finished: ["d"]) }.map(\.id), ["d", "a", "b"])
        let old = Sess(["sessionId": "o", "updatedAt": 1_000_000])!, now = Date(timeIntervalSince1970: 1_000 + 7300)
        XCTAssertFalse(recentChat(old, busy: [], now: now, open: nil, waiting: [], finished: []))
        XCTAssertTrue(recentChat(old, busy: [], now: Date(timeIntervalSince1970: 1_000 + 7100), open: nil, waiting: [], finished: []))
        XCTAssertTrue(recentChat(old, busy: [], now: now, open: "o", waiting: [], finished: []), "the open chat stays")
        XCTAssertTrue(recentChat(old, busy: ["o"], now: now, open: nil, waiting: [], finished: []), "a running chat stays")
        // Green dots from the Mac: idle root chats only, never the chat on screen, never an id the list does not have.
        // "a" waits for its running subagent "k", so it shows the spinner, not a dot.
        XCTAssertEqual(shownUnread(host: ["a", "b", "k", "d", "gone"], sessions: all, open: nil), ["d"])
        XCTAssertEqual(shownUnread(host: ["d"], sessions: all, open: "d"), [], "the chat on screen is read")
        XCTAssertEqual(shownUnread(host: [], sessions: all, open: nil), [], "read on the Mac: the dot goes")
        let idle = [s("a", false, nil), s("k", false, "a")]
        XCTAssertEqual(shownUnread(host: ["a", "k"], sessions: idle, open: nil), ["a"], "a subagent never gets a dot")
        XCTAssertEqual(shownUnread(host: ["d"], sessions: all, archived: ["d"], open: nil), [], "DSH shows no dot on an archived chat")
    }

    /// The Sessions count is the Mac's count: only the Mac's list gives dots (the bug: a Mac without the `unread` route
    /// made the phone guess, and 8 chats read on the Mac kept their dots here while DSH showed none).
    func testListDots() {
        let all = ["a", "b", "c", "d", "e", "f", "g", "h"].map { Sess(["sessionId": $0, "running": false])! }
        let kept = Set(all.map(\.id))
        XCTAssertEqual(listDots(host: nil, route: false, kept: kept, sessions: all, archived: [], open: nil), [], "no route: no guess, no dot")
        XCTAssertEqual(listDots(host: [], route: true, kept: kept, sessions: all, archived: [], open: nil), [], "read on the Mac: 0, as in DSH")
        XCTAssertEqual(listDots(host: ["b"], route: true, kept: kept, sessions: all, archived: ["a"], open: nil), ["b"])
        XCTAssertEqual(listDots(host: nil, route: true, kept: ["a", "b", "gone"], sessions: all, archived: ["a"], open: "b"), [],
                       "the Mac did not answer: the last list stays, filtered")
        XCTAssertEqual(listDots(host: nil, route: nil, kept: ["c"], sessions: all, archived: [], open: nil), ["c"], "before /me: the last list stays")
    }

    /// Queue edit: the content that a save sends. Kept attachments stay as they are and in order, the text keeps its place.
    func testQueueEditContent() {
        let img = { (id: String) -> J in ["type": "image", "attachment": ["attachmentId": id]] }
        let file = { (id: String, name: String) -> J in ["type": "file", "attachment": ["attachmentId": id, "name": name]] }
        let parts = { (c: [J]?) in (c ?? []).map { p in [p["type"] as? String ?? "", p["text"] as? String ?? p["attachmentId"] as? String ?? p["receiptId"] as? String ?? p["data"] as? String ?? ""] } }
        let textFirst: [J] = [["type": "text", "text": "hi"], img("a1"), file("f1", "spec.pdf")]
        // Text only changed: every attachment stays.
        XCTAssertEqual(parts(queueEditContent(original: textFirst, text: " hello ", keep: ["a1", "f1"], newImages: [], newFiles: [])),
                       [["text", "hello"], ["image", "a1"], ["file", "f1"]])
        // One image removed: the others stay in their own order (not the order of `keep`); the text stays after them.
        let attsFirst: [J] = [img("a1"), img("a2"), img("a3"), ["type": "text", "text": "x"]]
        XCTAssertEqual(parts(queueEditContent(original: attsFirst, text: "x", keep: ["a3", "a1"], newImages: [], newFiles: [])),
                       [["image", "a1"], ["image", "a3"], ["text", "x"]])
        // No text before: a new text goes after the attachments. A text-only message (or plain string) keeps its text first.
        XCTAssertEqual(parts(queueEditContent(original: [img("a1")], text: "new", keep: ["a1"], newImages: [], newFiles: [])), [["image", "a1"], ["text", "new"]])
        XCTAssertEqual(parts(queueEditContent(original: "old", text: "new", keep: [], newImages: [Data([1, 2])], newFiles: [])), [["text", "new"], ["image", "AQI="]])
        // New image and new file: after the kept ones, before a text that came after the attachments.
        let added = queueEditContent(original: textFirst, text: "hi", keep: ["a1", "f1"], newImages: [Data([1, 2])], newFiles: ["r1"])
        XCTAssertEqual(parts(added), [["text", "hi"], ["image", "a1"], ["file", "f1"], ["image", "AQI="], ["file", "r1"]])
        XCTAssertEqual(added?[3]["mediaType"] as? String, "image/jpeg")
        XCTAssertEqual(parts(queueEditContent(original: attsFirst, text: "x", keep: ["a2"], newImages: [], newFiles: ["r1"])), [["image", "a2"], ["file", "r1"], ["text", "x"]])
        // Blank text is left out; nothing left (or a block that the editor does not know) cannot be saved.
        XCTAssertEqual(parts(queueEditContent(original: textFirst, text: " \n ", keep: ["f1"], newImages: [], newFiles: [])), [["file", "f1"]])
        XCTAssertNil(queueEditContent(original: textFirst, text: "  ", keep: [], newImages: [], newFiles: []))
        XCTAssertNil(queueEditContent(original: [["type": "audio"], ["type": "text", "text": "x"]], text: "x", keep: [], newImages: [], newFiles: []))
        // A message that carries the same image twice: one keep keeps one block.
        XCTAssertEqual(parts(queueEditContent(original: [img("a1"), img("a1")], text: "", keep: ["a1"], newImages: [], newFiles: [])), [["image", "a1"]])
        // The editor's text: the text blocks only, without the 🖼 / 📎 markers of the queue row.
        XCTAssertEqual(queueEditText(textFirst), "hi"); XCTAssertEqual(queueEditText("plain"), "plain")
        XCTAssertEqual(queueAttachments(textFirst)?.map(\.name), ["image", "spec.pdf"])
        XCTAssertNil(queueAttachments([["type": "image"]]), "an image without an id cannot be kept")
        // `seen`: the message as the editor showed it, in index.js seenOf's form.
        let seen = try! JSONSerialization.data(withJSONObject: queueEditSeen(textFirst + [["type": "file"]]))
        XCTAssertEqual(String(decoding: seen, as: UTF8.self), #"[["text","hi"],["image","a1"],["file","f1"],["file",null]]"#)
        XCTAssertEqual(String(decoding: try! JSONSerialization.data(withJSONObject: queueEditSeen("old")), as: UTF8.self), #"[["text","old"]]"#)
    }

    /// Queue edit: who gets Edit, and one change per queued message at a time (editor, save, move, Send now, Remove).
    @MainActor func testQueueEditGuards() async {
        let c = Client()
        let saved = c.pairings, savedFp = c.activeFp
        defer { c.pairings = saved; c.activeFp = savedFp }
        // Nothing listens on port 9: a call that goes out fails after the network answers.
        c.pairings = [Pairing(host: "127.0.0.1", port: 9, fp: "q1", token: "t", deviceId: "d", name: "n", expiresAt: "")]
        c.activeFp = "q1"; c.current = "s"
        let user: J = ["kind": "user"]
        let a: J = ["id": "a", "source": user, "content": [["type": "text", "text": "one"]]]
        let b: J = ["id": "b", "source": user, "content": [["type": "text", "text": "two"]]]
        let pic: J = ["id": "p", "source": user, "content": [["type": "text", "text": "see"], ["type": "image", "attachment": ["attachmentId": "i1"]]]]
        c.inbox = ["next-turn": [a, b, pic]]
        // An older plugin without queue-edit: a message with an image gets no Edit (a save would drop the image).
        XCTAssertTrue(c.queueEditable(a)); XCTAssertFalse(c.queueEditable(pic)); XCTAssertFalse(c.beginQueueEdit(pic))
        c.plus = ["queue-edit"]
        XCTAssertTrue(c.queueEditable(pic)); XCTAssertTrue(c.queueEditsAttachments(a))
        var steer = pic; steer["id"] = "q"; c.inbox["next-step"] = [steer]
        XCTAssertFalse(c.queueEditable(steer), "a steering message is not a next-turn message of the Mac's route")
        c.plus = []
        // An open editor: no second editor, no move, no Send now / Remove for that message (nothing goes out).
        XCTAssertTrue(c.beginQueueEdit(a))
        XCTAssertFalse(c.beginQueueEdit(b), "one editor at a time")
        do { try await c.moveQueued(from: 0, to: 1) } catch { XCTFail("a move while a message is edited must do nothing: \(error)") }
        XCTAssertFalse(c.movingQueue)
        do { try await c.updateQueue("a", ["kind": "remove"]) } catch { XCTFail("no Remove for the edited message: \(error)") }
        var other = false
        do { try await c.updateQueue("b", ["kind": "remove"]) } catch { other = true }
        XCTAssertTrue(other, "another message still goes to the Mac")
        // A save runs: a second save sends nothing; the editor closed meanwhile keeps the guard until the save ends.
        let first = Task { try await c.saveQueued(a, text: "one!", keep: [], images: [], files: []) }
        for _ in 0..<1000 where c.editingQueued?.saving != true { await Task.yield() }
        XCTAssertEqual(c.editingQueued?.saving, true)
        let second = try? await c.saveQueued(a, text: "again", keep: [], images: [], files: [])
        XCTAssertEqual(second, false, "a second save while one runs does nothing")
        c.endQueueEdit("a")
        XCTAssertNotNil(c.editingQueued, "closing the editor does not open the queue while its save runs")
        var failed = false
        do { _ = try await first.value } catch { failed = true }
        XCTAssertTrue(failed, "no Mac on that port")
        XCTAssertNil(c.editingQueued, "the save ended after the editor closed: the guard opens")
        // A failed save keeps the editor (and the guard); Cancel opens it.
        XCTAssertTrue(c.beginQueueEdit(a))
        _ = try? await c.saveQueued(a, text: "one!", keep: [], images: [], files: [])
        XCTAssertEqual(c.editingQueued, Client.QueuedEdit(id: "a", session: "s"), "after a failure the editor stays open")
        c.endQueueEdit("a"); XCTAssertNil(c.editingQueued)
        // An empty message cannot be saved, and nothing goes out.
        XCTAssertTrue(c.beginQueueEdit(a))
        var empty: String?
        do { _ = try await c.saveQueued(a, text: "  ", keep: [], images: [], files: []) } catch { empty = error.localizedDescription }
        XCTAssertEqual(empty, "Write a message or keep an attachment.")
        c.endQueueEdit("a")
        // A running move keeps the editor closed.
        let move = Task { try await c.moveQueued(from: 0, to: 1) }
        for _ in 0..<1000 where !c.movingQueue { await Task.yield() }
        XCTAssertTrue(c.movingQueue, "the move runs")
        XCTAssertFalse(c.beginQueueEdit(b), "no editor while a move runs")
        _ = try? await move.value
        XCTAssertFalse(c.movingQueue)
        XCTAssertTrue(c.beginQueueEdit(b), "the editor opens after the move")
        c.endQueueEdit("b")
    }

    /// Copy message link: the same link and the same two forms as client.js messageLink / messageLinkRule.
    func testMessageLink() {
        XCTAssertEqual(messageLink("abc", 42), "dsh-session:ImFiYyI#42")
        let id = "session-5e87ba98-b640-4cc7-b8a7-877edc05c3aa"
        let text = "see dsh-session:ImFiYyI#42 and @\(id)#5."
        let found = parseMessageLink(text)
        XCTAssertEqual(found.map(\.sessionId), ["abc", id]); XCTAssertEqual(found.map(\.seq), [42, 5])
        XCTAssertEqual(found.map { String(text[$0.range]) }, ["dsh-session:ImFiYyI#42", "@\(id)#5"], "the end of a sentence is not in the link")
        XCTAssertEqual(parseMessageLink(messageLink("a/b?", 7)).first?.sessionId, "a/b?")
        // Refused: not base64url, padding, no seq, a decimal or negative seq, a payload that dsh does not write, not a string.
        for bad in ["dsh-session:!!#1", "dsh-session:ImFiYyI=#1", "dsh-session:ImFiYyI", "dsh-session:ImFiYyI#1.5", "dsh-session:ImFiYyI#-1",
                    "dsh-session:ImFiYyJ#1", "dsh-session:MQ#1", "dsh-session:ImFiYyI#12x", "@\(id)#1.5", "@\(id)#2#3", "@other-x#1"] {
            XCTAssertTrue(parseMessageLink(bad).isEmpty, bad)
        }
    }

    /// Open message: the shown row nearest before the message; assistant rows keep their seq too.
    @MainActor func testJumpTarget() {
        let c = Client()
        c.replaySnapshot([
            ["type": "user/message", "seq": 1, "data": ["content": "one", "source": ["kind": "user"]]],
            ["type": "assistant/message", "seq": 2, "data": ["message": ["content": [["type": "text", "text": "A1"]]]]],
            ["type": "user/message", "seq": 5, "data": ["content": "two", "source": ["kind": "user"]]],
            ["type": "assistant/message", "seq": 7, "data": ["message": ["content": [["type": "text", "text": "A2"]]]]],
        ])
        XCTAssertEqual(c.transcript.map(\.seq), [1, 2, 5, 7], "assistant rows have a seq")
        let rows = chatRows(c.transcript, open: [], running: false)
        XCTAssertEqual(jumpTarget(rows, seq: 5), c.transcript[2].id)
        XCTAssertEqual(jumpTarget(rows, seq: 6), c.transcript[2].id, "a row that does not show: the one before it")
        XCTAssertEqual(jumpTarget(rows, seq: 99), c.transcript[3].id)
        XCTAssertNil(jumpTarget(rows, seq: 0))
        // A chat that is not in the list: a notice and no jump. Else the chat opens and the jump waits for it.
        c.sessions = [Sess(["sessionId": "s1"])!]
        c.openMessage("gone", seq: 3)
        XCTAssertEqual(c.error, "This message is not in the chat any more."); XCTAssertNil(c.jump)
        c.openMessage("s1", seq: 3)
        XCTAssertEqual(c.current, "s1"); XCTAssertEqual(c.jump?.seq, 3)
    }

    /// Changes: This chat is mode=chat; Hide whitespace adds ws=1 to every mode, commit and diff calls too.
    func testChangesQuery() {
        XCTAssertEqual(changesQuery("s", mode: "chat", ws: false), ["sessionId": "s", "mode": "chat"])
        XCTAssertEqual(changesQuery("s", mode: "uncommitted", ws: true), ["sessionId": "s", "mode": "uncommitted", "ws": "1"])
        XCTAssertEqual(changesQuery("s", mode: "commit", ws: true, commit: "abc", path: "a.txt"),
                       ["sessionId": "s", "mode": "commit", "ws": "1", "commit": "abc", "path": "a.txt"])
    }

    /// Mark all as read: only the chats of that project with a green dot.
    func testUnreadIn() {
        XCTAssertEqual(unreadIn(["a", "b", "c"], finished: ["b", "c", "x"]), ["b", "c"])
        XCTAssertEqual(unreadIn(["a"], finished: []), [])
    }

    /// Redo: the same offer rule as index.js redoTarget; the offer goes once anything comes after the rollback.
    @MainActor func testRedoOffer() {
        let ev: [J] = [
            ["type": "user/message", "seq": 1, "data": ["content": "one", "source": ["kind": "user"]]],
            ["type": "assistant/message", "seq": 2, "data": ["message": ["content": [["type": "text", "text": "A1"]]]]],
        ]
        let marker: J = ["type": "user/message", "seq": 5, "sourceEventSeqs": [1], "data": ["content": [], "source": ["kind": rollbackSource]]]
        XCTAssertNil(redoTarget(ev)); XCTAssertEqual(redoTarget(ev + [marker]), 5)
        var rewind = marker; rewind["data"] = ["content": [], "source": ["kind": "dsh-rewind"]]
        XCTAssertNil(redoTarget(ev + [rewind]), "only Composer Plus rollbacks can be redone")
        var empty = marker; empty["sourceEventSeqs"] = [Int]()
        XCTAssertNil(redoTarget(ev + [empty]))
        let note: J = ["type": "user/message", "seq": 6, "data": ["content": "ctx", "source": ["kind": "runtime-context"]]]
        XCTAssertNil(redoTarget(ev + [marker, note]), "a later message ends the offer")
        XCTAssertEqual(redoShown(offer: 5, events: ev + [marker], running: false), 5)
        XCTAssertNil(redoShown(offer: 5, events: ev + [marker], running: true), "not while the chat runs")
        XCTAssertNil(redoShown(offer: 4, events: ev + [marker], running: false), "an older offer")
        XCTAssertNil(redoShown(offer: nil, events: ev + [marker], running: false))
        let c = Client()
        c.replaySnapshot(ev + [marker]); c.redoOffer = 5
        XCTAssertEqual(c.redoSeq, 5)
        c.apply(["type": "user/message", "seq": 6, "data": ["content": "three", "source": ["kind": "user"]]])
        XCTAssertNil(c.redoSeq, "a new message hides the offer")
    }

    /// Redo: one at a time. A second call while one runs sends nothing; an error opens the guard again.
    @MainActor func testRedoRunsOnce() async {
        let c = Client()
        let saved = c.pairings, savedFp = c.activeFp
        defer { c.pairings = saved; c.activeFp = savedFp }
        // Nothing listens on port 9: the first call waits for the network, then fails.
        c.pairings = [Pairing(host: "127.0.0.1", port: 9, fp: "r1", token: "t", deviceId: "d", name: "n", expiresAt: "")]
        c.activeFp = "r1"; c.current = "s"
        let first = Task { try await c.redo(5, files: false, overwrite: false) }
        for _ in 0..<1000 where !c.redoing { await Task.yield() }
        XCTAssertTrue(c.redoing, "the first redo runs")
        let second = try? await c.redo(5, files: true, overwrite: true)
        XCTAssertEqual(second ?? ["threw"], [], "a second redo while one runs does nothing")
        let failed: Bool
        do { _ = try await first.value; failed = false } catch { failed = true }
        XCTAssertTrue(failed, "no Mac on that port")
        XCTAssertFalse(c.redoing, "the guard opens again after an error")
    }

    /// Waiting indicators: a dropped live link retries as "Connecting…" (not the offline view), the address that answered
    /// last goes first (no 5 s wait on the dead LAN address from another Wi‑Fi), and a sent message waits as "Sending…"
    /// until the Mac's copy (same request id) comes, in the chat or in its queue.
    @MainActor func testWaitingIndicators() {
        XCTAssertTrue(afterDrop(live: true, attempt: 3) == (0, .connecting), "a link that worked: a quiet retry")
        XCTAssertTrue(afterDrop(live: false, attempt: 0) == (1, .reconnecting), "a connect that failed: an attempt")
        let order = { (wifi: Bool, last: Client.Route?) in addressOrder(host: "192.168.1.4", ts: "100.64.0.9", onWiFi: wifi, last: last).map(\.1) }
        XCTAssertEqual(order(true, nil), [.lan, .tailscale])
        XCTAssertEqual(order(false, nil), [.tailscale, .lan])
        XCTAssertEqual(order(true, .tailscale), [.tailscale, .lan], "another Wi‑Fi: Tailscale answered last, so it goes first")
        XCTAssertEqual(order(false, .lan), [.lan, .tailscale])
        XCTAssertEqual(addressOrder(host: "192.168.1.4", ts: nil, onWiFi: true, last: .tailscale).map(\.1), [.lan], "no tailnet address")
        XCTAssertEqual(promptRequestId(["source": ["kind": "user", "rpcId": "r1"]]), "r1")
        XCTAssertNil(promptRequestId(["source": ["kind": "runtime-context"]]))

        let c = Client()
        c.current = "s1"
        c.outgoing = [Outgoing(id: "r1", session: "s1", text: "hi", attachments: 0), Outgoing(id: "r2", session: "s1", text: "next", attachments: 0)]
        c.apply(["type": "user/message", "seq": 4, "data": ["content": "other", "source": ["kind": "user", "rpcId": "zz"]]])
        XCTAssertEqual(c.outgoing.map(\.id), ["r1", "r2"], "another message does not end the wait")
        c.apply(["type": "user/message", "seq": 5, "data": ["content": "hi", "source": ["kind": "user", "rpcId": "r1"]]])
        XCTAssertEqual(c.outgoing.map(\.id), ["r2"], "the Mac's copy replaces the Sending… bubble")
        c.apply(["type": "agent/inbox/spliced", "seq": 6, "data": ["target": "next-turn", "start": 0, "removedCount": 0,
                                                                   "inserted": [["id": "m2", "content": "next", "source": ["kind": "user", "rpcId": "r2"]]]]])
        XCTAssertTrue(c.outgoing.isEmpty, "a message that waits in the queue shows there")
        XCTAssertEqual(c.queued.count, 1)

        // A chat that opens shows a spinner until its snapshot, not the empty-chat screen.
        c.loadingChat = true
        c.replaySnapshot([])
        XCTAssertFalse(c.loadingChat)
        // Each waiting action is counted while it runs; the pill shows only after 0.4 s and goes with the last wait.
        c.run { try await Task.sleep(for: .milliseconds(900)) }
        XCTAssertEqual(c.waiting, 1)
        c.run(waits: false) {}
        XCTAssertEqual(c.waiting, 1, "an action with its own progress is not counted")
        XCTAssertFalse(c.waitShown, "a quick answer shows nothing")
        let shown = expectation(description: "pill after 0.4 s")
        Task { @MainActor in while !c.waitShown { try? await Task.sleep(for: .milliseconds(20)) }; shown.fulfill() }
        wait(for: [shown], timeout: 2)
        let done = expectation(description: "count back to 0, pill gone")
        Task { @MainActor in while c.waiting > 0 || c.waitShown { try? await Task.sleep(for: .milliseconds(20)) }; done.fulfill() }
        wait(for: [done], timeout: 3)
    }

    @MainActor func testSessionsPlaceholderAndRunning() {
        XCTAssertEqual(sessionsPlaceholder(loaded: false, count: 0, state: .connecting), .loading)
        // no cached sessions without a live link, even when a list was loaded before
        XCTAssertEqual(sessionsPlaceholder(loaded: false, count: 0, state: .off), .offline)
        XCTAssertEqual(sessionsPlaceholder(loaded: true, count: 3, state: .reconnecting), .offline)
        XCTAssertEqual(sessionsPlaceholder(loaded: true, count: 3, state: .off), .offline)
        XCTAssertEqual(sessionsPlaceholder(loaded: true, count: 0, state: .connected), .empty)
        XCTAssertEqual(sessionsPlaceholder(loaded: false, count: 0, state: .connected), .loading)
        XCTAssertEqual(sessionsPlaceholder(loaded: true, count: 3, state: .connected), SessionsPlaceholder.none)
        // As in DSH desktop: a chat runs while its subagent runs.
        let s = { (id: String, run: Bool) in Sess(["sessionId": id, "running": run])! }
        let k = { (id: String, parent: String, run: Bool) in Sess(["sessionId": id, "parentSessionId": parent, "origin": "subagent", "running": run])! }
        let busy = [s("p", false), k("p1", "p", true)]
        XCTAssertTrue(isRunning(busy[0], busy)); XCTAssertFalse(isRunning(s("q", false), busy))
        XCTAssertEqual(shownUnread(host: ["p"], sessions: busy, open: nil), [], "a chat whose subagent runs shows the spinner, not a dot")
    }
}

/// Sessions lag, the chat's end and long thinking (iPhone 13): what the screens read is cheap and stays correct.
@MainActor final class SmoothChatTests: XCTestCase {
    /// `runningIds` gives the same answer as `isRunning` for each chat: own turn, a running subagent, nested subagents.
    func testRunningIdsMatchIsRunning() {
        let s = { (id: String, run: Bool, parent: String?) in Sess(["sessionId": id, "running": run, "parentSessionId": parent as Any, "origin": "subagent"])! }
        let all = [s("a", false, nil), s("a1", true, "a"), s("b", true, nil), s("c", false, nil), s("c1", false, "c"), s("d", false, nil),
                   s("d1", false, "d"), s("d2", true, "d1"), s("x", false, "gone")]
        let busy = runningIds(all)
        for x in all { XCTAssertEqual(busy.contains(x.id), isRunning(x, all), x.id) }
        XCTAssertEqual(busy, ["a", "a1", "b", "d1", "d2"], "a running subagent counts for its parent only, not two levels up")
        XCTAssertTrue(runningIds([]).isEmpty)
    }

    /// A token changes only `live`: the views that observe Client (Sessions too) are not redrawn for each one.
    func testStreamingDoesNotRepublishClient() {
        let c = Client()
        c.running = true
        var sent = 0
        let sub = c.objectWillChange.sink { sent += 1 }
        defer { sub.cancel() }
        c.streamFrame(["type": "start"])
        for i in 0..<50 { c.streamFrame(["type": "chunk", "chunk": ["type": "reasoning-delta", "text": "r\(i) "]]) }
        XCTAssertEqual(sent, 0, "thinking tokens do not redraw Client's views")
        for i in 0..<50 { c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": "t\(i) "]]) }
        XCTAssertEqual(sent, 1, "only the first text token: `answering` goes on")
        XCTAssertTrue(c.answering)
        XCTAssertEqual(c.live.reasoning, (0..<50).map { "r\($0) " }.joined())
        XCTAssertEqual(c.live.streaming, (0..<50).map { "t\($0) " }.joined())
        c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": ""]])
        XCTAssertEqual(sent, 1, "an empty token changes nothing")
        c.streamFrame(["type": "end"])
        XCTAssertEqual(c.live.streaming, ""); XCTAssertEqual(c.live.reasoning, ""); XCTAssertFalse(c.answering)
        // A new chat starts with no stream text of the old one.
        c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": "old"]])
        c.follow("other")
        XCTAssertEqual(c.live.streaming, ""); XCTAssertFalse(c.answering)
    }

    /// A burst of list events loads the list at most twice: once now, once after it for the events during the load.
    func testCoalescedRunsAtMostTwice() async {
        var runs = 0
        let work = Coalesced { runs += 1; try? await Task.sleep(for: .milliseconds(120)) }
        for _ in 0..<5 { work.run() }
        try? await Task.sleep(for: .milliseconds(40))
        XCTAssertEqual(runs, 1, "calls before the load starts join it")
        for _ in 0..<3 { work.run() }
        try? await Task.sleep(for: .milliseconds(500))
        XCTAssertEqual(runs, 2, "calls while it loads: one more load after it")
        work.run()
        try? await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(runs, 3, "a call after the end runs again")
        let one = Coalesced { runs += 10 }
        one.run()
        try? await Task.sleep(for: .milliseconds(50))
        XCTAssertEqual(runs, 13, "a single call runs once")
    }

    /// The chat follows its end until you drag; it follows again when your scroll stops near the end.
    func testScrollFollow() {
        let g = { (offset: CGFloat, content: CGFloat, bottom: CGFloat) in
            ScrollGeometry(contentOffset: CGPoint(x: 0, y: offset), contentSize: CGSize(width: 390, height: content),
                           contentInsets: EdgeInsets(top: 0, leading: 0, bottom: bottom, trailing: 0), containerSize: CGSize(width: 390, height: 700))
        }
        XCTAssertEqual(maxOffset(g(0, 2000, 0)), 1300)
        XCTAssertEqual(bottomGap(g(1300, 2000, 0)), 0, "at the end")
        XCTAssertEqual(bottomGap(g(1420, 2000, 120)), 0, "at the end over a 120 pt composer")
        XCTAssertEqual(bottomGap(g(1000, 2000, 120)), 420)
        XCTAssertLessThanOrEqual(bottomGap(g(0, 300, 0)), 0, "a short chat is at its end")
        XCTAssertFalse(scrollFollow(from: .idle, to: .interacting, gap: 0, follow: true), "a drag stops it")
        XCTAssertTrue(scrollFollow(from: .idle, to: .tracking, gap: 0, follow: true), "a touch is not a drag")
        XCTAssertTrue(scrollFollow(from: .tracking, to: .idle, gap: 300, follow: true), "a tap keeps following while the reply grows")
        XCTAssertFalse(scrollFollow(from: .tracking, to: .idle, gap: 0, follow: false), "a tap keeps reading")
        XCTAssertTrue(scrollFollow(from: .interacting, to: .decelerating, gap: 500, follow: true), "no decision while it moves")
        XCTAssertTrue(scrollFollow(from: .decelerating, to: .idle, gap: 30, follow: false), "your scroll stops near the end: follow again")
        XCTAssertFalse(scrollFollow(from: .decelerating, to: .idle, gap: 300, follow: true), "your scroll stops up in the chat: stay")
        XCTAssertFalse(scrollFollow(from: .animating, to: .idle, gap: 0, follow: false), "an app scroll (Find, Open message) keeps it off")
        XCTAssertTrue(scrollFollow(from: .animating, to: .idle, gap: 900, follow: true), "an app scroll keeps it on")
        // a just-opened chat keeps following until it really sits at the end
        XCTAssertTrue(openingFollows(gap: 300))
        XCTAssertFalse(openingFollows(gap: 1))
        XCTAssertFalse(openingFollows(gap: 0))
        XCTAssertFalse(openingFollows(gap: -20), "a short chat is at its end")
        // a right swipe from the left edge is the Main menu...
        XCTAssertTrue(menuSwipe(start: CGPoint(x: 5, y: 300), translation: CGSize(width: 120, height: 10)))
        XCTAssertFalse(menuSwipe(start: CGPoint(x: 60, y: 300), translation: CGSize(width: 120, height: 10)), "not from the edge")
        XCTAssertFalse(menuSwipe(start: CGPoint(x: 5, y: 300), translation: CGSize(width: 40, height: 10)), "too short")
        XCTAssertFalse(menuSwipe(start: CGPoint(x: 5, y: 300), translation: CGSize(width: 120, height: 200)), "a diagonal scroll")
        XCTAssertFalse(menuSwipe(start: CGPoint(x: 5, y: 300), translation: CGSize(width: -120, height: 10)), "left")
    }
}

final class UserTextTests: XCTestCase {
    func testUserText() {
        XCTAssertTrue(userText(URLError(.timedOut)).contains("too long"))
        XCTAssertTrue(userText(URLError(.cannotConnectToHost)).contains("reach the Mac"))
        XCTAssertEqual(userText(Fail("x")), "x")
        XCTAssertTrue(gatewayText(429, "rate limited").contains("Too many"))
        XCTAssertTrue(gatewayText(403, "endpoint not allowed").contains("phone"))
        XCTAssertTrue(gatewayText(400, "body too large").contains("too large to send"))
        XCTAssertEqual(gatewayText(500, "HTTP 500"), "HTTP 500")
    }
}


/// Changes → Tree: the branch list and a branch's commits from `/plus/graph` (the same answers as test/changes.test.mjs).
final class BranchTreeTests: XCTestCase {
    func testBranchParsing() {
        let b = GraphBranch(["ref": "refs/heads/main", "name": "main", "kind": "local", "current": true, "sha": "abc", "time": 5, "author": "Demo", "subject": "Init"])
        XCTAssertEqual(b?.ref, "refs/heads/main"); XCTAssertEqual(b?.current, true); XCTAssertEqual(b?.time, 5); XCTAssertEqual(b?.subject, "Init")
        XCTAssertEqual(GraphBranch(["ref": "refs/remotes/origin/main", "name": "origin/main", "kind": "remote", "sha": "abc"])?.current, false)
        XCTAssertNil(GraphBranch(["name": "no ref", "kind": "local", "sha": "abc"]))
        let parsed = GraphCommit(["sha": "abc", "refs": [["name": "main", "kind": "local", "current": true], ["kind": "tag"]], "author": "Demo", "time": 5, "subject": "Init"])
        XCTAssertEqual(parsed?.refs, [GraphRef(name: "main", kind: "local", current: true)])
        XCTAssertEqual(parsed?.author, "Demo"); XCTAssertEqual(parsed?.time, 5)
        XCTAssertNil(GraphCommit(["subject": "no id"]))
    }
    /// How many commits have a match in the main branch: only for a branch that the main branch does not have; no note
    /// without a count (`{}`) or from an older Mac, which ignores `match=1` and sends the commits.
    func testBranchMatch() throws {
        let m = try XCTUnwrap(BranchMatch(["match": ["main": "main", "total": 9, "equal": 3, "changed": 4]]))
        XCTAssertEqual(m.lines(bundle: uiBundle("en")), ["Commits with a match in main: 7 of 9", "Same change (spaces ignored): 3 · Similar change: 4",
            "For information only. A match does not prove that main has the work: a similar change can miss a part of it, and the same change can be reverted later. Squashed commits can show no match. Merge commits are not counted."])
        XCTAssertEqual(m.lines(bundle: uiBundle("tr")).first, "main dalında karşılığı olan commit: 7 / 9")
        XCTAssertNil(BranchMatch([:])); XCTAssertNil(BranchMatch(["repo": true, "commits": [J]()])); XCTAssertNil(BranchMatch(["match": ["main": "main", "total": 9]]))
        func asks(_ state: String?, _ reached: Bool) -> Bool {
            var j: J = ["ref": "refs/heads/x", "name": "x", "kind": "local", "sha": "x", "reached": reached]; j["state"] = state
            return GraphBranch(j).map(BranchMatch.asks) ?? false
        }
        XCTAssertTrue(asks("waiting", false)); XCTAssertTrue(asks("merged", false), "merged into a branch that main does not have")
        XCTAssertFalse(asks("merged", true)); XCTAssertFalse(asks("main", true)); XCTAssertFalse(asks(nil, false), "a Mac from before the map")
        // The same commits ask no second time (back from a commit); a new branch commit, a new main commit and a pull do.
        func key(_ tip: String, _ main: String?, _ pulls: Int) -> String {
            var j: J = ["commits": [["sha": tip], ["sha": "old"]]]; j["mainSha"] = main
            return BranchMatch.key(j, pulls: pulls)
        }
        XCTAssertEqual(key("a", "m", 0), key("a", "m", 0))
        XCTAssertEqual(Set([key("a", "m", 0), key("b", "m", 0), key("a", "n", 0), key("a", nil, 0), key("a", "m", 1)]).count, 5)
        XCTAssertFalse(BranchMatch.key([:], pulls: 0).isEmpty, "empty means: no commits yet")
    }
    func testCommitTags() {
        let side = GraphBranch(["ref": "refs/heads/side", "name": "side", "kind": "local", "sha": "s"])!
        let c = GraphCommit(sha: "s", refs: [GraphRef(name: "v1", kind: "tag"), GraphRef(name: "origin/side", kind: "remote"), GraphRef(name: "side", kind: "local"),
                                              GraphRef(name: "main", kind: "local", current: true), GraphRef(name: "side", kind: "remote")])
        // The open branch is not repeated; a remote "side" is another branch and stays.
        XCTAssertEqual(commitTags(c, of: side).map(\.key), ["local:main", "remote:origin/side", "remote:side", "tag:v1"])
        XCTAssertEqual(gatewayText(404, "no such branch"), "This branch no longer exists.")
    }

    /// The branch map: the Mac's order is the current branch first, then newest commit first (as `branchMap` sends it).
    let map: [GraphBranch] = ([
        ["ref": "refs/heads/sub", "name": "sub", "kind": "local", "current": true, "sha": "s", "state": "waiting", "reached": false, "target": "refs/heads/feat-a", "level": 2],
        ["ref": "refs/heads/main", "name": "main", "kind": "local", "sha": "m", "state": "main", "reached": true, "level": 0],
        ["ref": "refs/heads/feat-b", "name": "feat-b", "kind": "local", "sha": "b", "state": "merged", "reached": true, "target": "refs/heads/main", "merge": "mmm", "level": 1],
        ["ref": "refs/heads/feat-a", "name": "feat-a", "kind": "local", "sha": "a", "state": "waiting", "reached": false, "target": "refs/heads/main", "level": 1],
        ["ref": "refs/remotes/origin/old", "name": "origin/old", "kind": "remote", "sha": "o", "state": "waiting", "reached": false, "level": 1],
    ] as [J]).compactMap(GraphBranch.init)

    func testMapFields() {
        XCTAssertEqual(map.count, 5)
        let b = map[2]
        XCTAssertEqual(b.state, "merged"); XCTAssertTrue(b.reached); XCTAssertEqual(b.target, "refs/heads/main"); XCTAssertEqual(b.merge, "mmm"); XCTAssertEqual(b.level, 1)
        // A waiting branch has no merge commit; a branch without a known start has no target either.
        XCTAssertNil(map[3].merge); XCTAssertEqual(map[3].target, "refs/heads/main"); XCTAssertFalse(map[3].reached)
        XCTAssertNil(map[4].target); XCTAssertNil(map[4].merge)
        // A fast-forward: merged with a target but no merge commit.
        let ff = GraphBranch(["ref": "refs/heads/ff", "name": "ff", "kind": "local", "sha": "f", "state": "merged", "reached": true, "target": "refs/heads/main", "level": 1])
        XCTAssertEqual(ff?.target, "refs/heads/main"); XCTAssertNil(ff?.merge)
        // A Mac from before the map: no state (the phone shows the old list), level 0.
        let old = GraphBranch(["ref": "refs/heads/main", "name": "main", "kind": "local", "sha": "m"])
        XCTAssertEqual(old?.state, ""); XCTAssertEqual(old?.reached, false); XCTAssertNil(old?.target); XCTAssertEqual(old?.level, 0)
    }

    func testMapOrder() {
        // The main branch, then each branch under its target in the Mac's order; a branch without a target last.
        XCTAssertEqual(mapOrder(map).map(\.name), ["main", "feat-b", "feat-a", "sub", "origin/old"])
        // A target that is not in the list (cut at 60 branches): the branch starts its own tree; no branch is lost.
        let cut = Array(map.filter { $0.name != "feat-a" })
        XCTAssertEqual(mapOrder(cut).map(\.name), ["main", "feat-b", "sub", "origin/old"])
        // A loop of targets (never sent): every branch still shows once.
        let loop = ([["ref": "refs/heads/x", "name": "x", "kind": "local", "sha": "1", "state": "waiting", "target": "refs/heads/y"],
                    ["ref": "refs/heads/y", "name": "y", "kind": "local", "sha": "2", "state": "waiting", "target": "refs/heads/x"]] as [J]).compactMap(GraphBranch.init)
        XCTAssertEqual(mapOrder(loop).map(\.name), ["x", "y"])
    }

    func testMapFilter() {
        let all = mapFilter(map, "all")
        XCTAssertEqual(all.map(\.branch.name), ["main", "feat-b", "feat-a", "sub", "origin/old"]); XCTAssertTrue(all.allSatisfy(\.picked))
        // Merged: feat-b, and (dimmed) the main branch that its arrow goes to.
        let merged = mapFilter(map, "merged")
        XCTAssertEqual(merged.map(\.branch.name), ["main", "feat-b"]); XCTAssertEqual(merged.map(\.picked), [false, true])
        // Waiting: the waiting branches and the way of each to the main branch.
        let waiting = mapFilter(map, "waiting")
        XCTAssertEqual(waiting.map(\.branch.name), ["main", "feat-a", "sub", "origin/old"]); XCTAssertEqual(waiting.map(\.picked), [false, true, true, true])
    }

    func testPendingQuery() {
        XCTAssertEqual(changesQuery("s", mode: "pending", ws: true, path: "a.txt", pending: ("refs/heads/feat-a", "refs/heads/main")),
                       ["sessionId": "s", "mode": "pending", "ws": "1", "path": "a.txt", "ref": "refs/heads/feat-a", "target": "refs/heads/main"])
        XCTAssertEqual(changesQuery("s", mode: "pending", ws: false, pending: ("refs/heads/feat-a", "refs/heads/main")),
                       ["sessionId": "s", "mode": "pending", "ref": "refs/heads/feat-a", "target": "refs/heads/main"])
    }
}

/// App lock: when it asks, what each answer does, and that the Face ID sheet itself (inactive) never starts a loop.
@MainActor final class AppLockTests: XCTestCase {
    /// A fake Face ID: answers from a list and counts the asks; `hold` keeps one ask open until `release`.
    final class FakeAuth {
        var answers: [UnlockResult] = []; var asks = 0
        var hold: CheckedContinuation<Void, Never>?; var holding = false
        func callAsFunction(_ reason: String) async -> UnlockResult {
            asks += 1
            if holding { await withCheckedContinuation { hold = $0 } }
            return answers.isEmpty ? .ok : answers.removeFirst()
        }
        func release() { holding = false; hold?.resume(); hold = nil }
    }
    func defaults() -> UserDefaults { let d = UserDefaults(suiteName: "applock-\(UUID().uuidString)")!; return d }
    /// Lets the unlock task that a phase change started run to its end (or to a held Face ID ask).
    func settle() async { for _ in 0..<20 { await Task.yield() }; try? await Task.sleep(for: .milliseconds(30)); for _ in 0..<20 { await Task.yield() } }

    func testOffByDefaultNeverAsks() async {
        let auth = FakeAuth(), lock = AppLock(defaults: defaults(), authenticate: auth.callAsFunction)
        XCTAssertFalse(lock.on); XCTAssertFalse(lock.locked); XCTAssertFalse(lock.covered)
        lock.phase(.background); lock.phase(.active); await settle()
        XCTAssertEqual(auth.asks, 0); XCTAssertFalse(lock.covered)
    }
    func testSwitchOnAsksFirstAndColdStartIsLocked() async {
        let d = defaults(), auth = FakeAuth()
        auth.answers = [.cancelled]
        let lock = AppLock(defaults: d, authenticate: auth.callAsFunction)
        let refused = await lock.setOn(true)
        XCTAssertFalse(refused); XCTAssertFalse(lock.on, "cancelled: the lock stays off")
        auth.answers = [.ok]
        let accepted = await lock.setOn(true)
        XCTAssertTrue(accepted); XCTAssertTrue(lock.on); XCTAssertFalse(lock.locked, "switching it on does not lock the open app")
        XCTAssertEqual(auth.asks, 2)
        let cold = AppLock(defaults: d, authenticate: auth.callAsFunction)
        XCTAssertTrue(cold.on); XCTAssertTrue(cold.locked); XCTAssertTrue(cold.covered, "a new start opens locked")
    }
    func testBackgroundLocksActiveAsksOnce() async {
        let d = defaults(); d.set(true, forKey: AppLock.key)
        let auth = FakeAuth(); auth.holding = true
        let lock = AppLock(defaults: d, authenticate: auth.callAsFunction)
        lock.phase(.active); await settle()
        lock.phase(.active); await settle() // a second active while Face ID runs: no second ask
        XCTAssertEqual(auth.asks, 1); XCTAssertTrue(lock.locked)
        auth.release(); await settle()
        XCTAssertFalse(lock.locked); XCTAssertFalse(lock.covered)
        lock.phase(.inactive); XCTAssertTrue(lock.covered, "inactive covers the screen"); XCTAssertFalse(lock.locked, "but does not lock")
        lock.phase(.active); await settle()
        XCTAssertEqual(auth.asks, 1, "the Face ID sheet (inactive → active) never asks again"); XCTAssertFalse(lock.covered)
        lock.phase(.background); XCTAssertTrue(lock.locked)
        lock.phase(.active); await settle()
        XCTAssertEqual(auth.asks, 2, "back from the background: asks again"); XCTAssertFalse(lock.locked)
    }
    func testCancelKeepsTheLockAndUnlockRetries() async {
        let d = defaults(); d.set(true, forKey: AppLock.key)
        let auth = FakeAuth(); auth.answers = [.cancelled, .failed("Face ID did not match."), .ok]
        let lock = AppLock(defaults: d, authenticate: auth.callAsFunction)
        lock.phase(.active); await settle()
        XCTAssertTrue(lock.locked); XCTAssertTrue(lock.covered); XCTAssertNil(lock.message)
        // The Face ID sheet makes the app inactive; when the user cancels it, the app is active again. That must not ask
        // again (seen on the simulator: Cancel → a new Face ID sheet, again and again). The Unlock button asks.
        lock.phase(.inactive); lock.phase(.active); await settle()
        XCTAssertEqual(auth.asks, 1, "a cancel never starts a new ask by itself")
        await lock.unlock()
        XCTAssertTrue(lock.locked); XCTAssertEqual(lock.message, "Face ID did not match.")
        await lock.unlock()
        XCTAssertFalse(lock.locked); XCTAssertNil(lock.message)
    }
    func testNoPasscodeTurnsTheLockOff() async {
        let d = defaults(); d.set(true, forKey: AppLock.key)
        let auth = FakeAuth(); auth.answers = [.noPasscode]
        let lock = AppLock(defaults: d, authenticate: auth.callAsFunction)
        lock.phase(.active); await settle()
        XCTAssertFalse(lock.on); XCTAssertFalse(lock.locked); XCTAssertFalse(d.bool(forKey: AppLock.key), "the user is never locked out")
        XCTAssertNotNil(lock.message)
        auth.answers = [.noPasscode]
        let on = await lock.setOn(true)
        XCTAssertFalse(on); XCTAssertFalse(lock.on)
    }
    func testSwitchOffNeedsNoFaceID() async {
        let d = defaults(); d.set(true, forKey: AppLock.key)
        let auth = FakeAuth(); auth.answers = [.ok]
        let lock = AppLock(defaults: d, authenticate: auth.callAsFunction)
        lock.phase(.active); await settle()
        XCTAssertFalse(lock.asking); XCTAssertFalse(lock.locked)
        let off = await lock.setOn(false)
        XCTAssertTrue(off); XCTAssertFalse(lock.on); XCTAssertEqual(auth.asks, 1, "only the unlock asked")
        lock.phase(.background); lock.phase(.active); await settle()
        XCTAssertFalse(lock.locked); XCTAssertEqual(auth.asks, 1)
    }
}

/// The agentbox ideas: Option buttons (`optionPicks`) and Next waiting chat (`nextWaiting`), the same rules as client.js.
final class AgentboxIdeasTests: XCTestCase {
    /// Option buttons: the same parser table as client.js (test/fixtures/option-lists.json, read from the repository).
    func testOptionListsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/option-lists.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 40)
        for c in cases {
            let text = c["text"] as? String ?? ""
            let want = (c["options"] as? [J] ?? []).map { ChatOption(n: $0["n"] as? Int ?? 0, label: $0["label"] as? String ?? "", text: $0["text"] as? String ?? "", recommended: $0["recommended"] as? Bool ?? false) }
            XCTAssertEqual(parseOptions(text), want, text)
        }
    }

    /// Approve button: the same table as client.js parseApprovals (test/fixtures/approval-blocks.json).
    func testApprovalBlocksMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/approval-blocks.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 100)
        for c in cases {
            let text = c["text"] as? String ?? ""
            XCTAssertEqual(onayBlocks(text).filter(approvable), c["sentences"] as? [String] ?? [], text)
        }
    }

    /// Approve button: the approvals that a chat offers now, the same table as client.js chatOffer
    /// (test/fixtures/pending-approvals.json, its `about` explains the fields).
    func testPendingApprovalsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/pending-approvals.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 46)
        let now = Date()
        for c in cases {
            let name = c["name"] as? String ?? ""
            var events: [J] = [], first: [Int] = [], seq = 0
            func add(_ type: String, _ data: J, _ more: J = [:]) {
                seq += 1
                events.append(["type": type, "seq": seq, "data": data].merging(more) { $1 })
            }
            for entry in try XCTUnwrap(c["log"] as? [J], name) {
                first.append(seq + 1)
                if let user = entry["user"] as? String {
                    add("user/message", ["content": [["type": "text", "text": user]] + (entry["image"] as? Bool == true ? [["type": "image"]] : []), "source": ["kind": "user"]])
                } else if let answer = entry["answer"] as? String {
                    let ms = Int((now.timeIntervalSince1970 - (entry["age"] as? Double ?? 1) * 3600) * 1000), end = entry["end"] as? String
                    add("turn/start", [:])
                    add("assistant/message", ["message": ["content": [["type": "text", "text": answer]]]], ["time": ms])
                    if end != "running" { add("turn/end", ["reason": ["kind": end == "stopped" ? "interrupted" : "completed"]]) }
                } else {
                    let back = try XCTUnwrap(entry["rollback"] as? Int, name)
                    add("user/message", ["content": [], "source": ["kind": rollbackSource]], ["sourceEventSeqs": Array(first[back]...seq)])
                }
            }
            let moved = (c["moved"] as? Double).map { now - $0 * 3600 }
            let offer = chatApprovals(events, from: (c["fork"] as? Int).map { first[$0] } ?? 0, moved: moved, now: now)
            XCTAssertEqual(offer?.sentences ?? [], c["pending"] as? [String], name)
            XCTAssertEqual(Set(offer?.items ?? []).count, offer?.items.count ?? 0, "each approval has its own identity: \(name)")
        }
    }

    /// Approve button on the phone: each approval waits on its own. One send ends only that one; the others stay while the
    /// chat runs, after your message and after a new start. A stopped turn, a withdrawn answer, a fork's inherited one and
    /// a subagent chat give none.
    @MainActor func testApproveClient() async throws {
        UserDefaults.standard.removeObject(forKey: "approvalsSent"); defer { UserDefaults.standard.removeObject(forKey: "approvalsSent") }
        let ask = "Onaylıyorum: feature/x dalını origin'e push et.", two = "Onaylıyorum: testleri çalıştır.", live = "CANLI DEPLOY DEMO 15c101d7 ŞİMDİ"
        let blk = "Hazır.\n\n```onay\n\(ask)\n```\n"
        let news: J = ["type": "user/message", "seq": 30, "data": ["content": "news", "source": ["kind": "composer-plus-assistant-news"]]]
        XCTAssertEqual(chatApprovals(turn(1, "a", blk))?.sentences, [ask])
        XCTAssertEqual(chatApprovals(turn(1, "a", blk))?.items.map(\.from), [3])
        XCTAssertEqual(chatApprovals(turn(1, "a", blk, end: nil))?.sentences, [ask], "a finished answer of a turn that still runs")
        XCTAssertNil(chatApprovals(turn(1, "a", blk, end: "interrupted")), "not after a stopped turn")
        XCTAssertEqual(chatApprovals(turn(1, "a", blk) + turn(10, "b", "Tamam."))?.sentences, [ask], "your message after the block does not end it")
        let kept = turn(1, "a", blk) + [news] + [["type": "turn/start", "seq": 31, "data": J()], ["type": "assistant/message", "seq": 32, "data": ["message": ["content": [["type": "text", "text": "Haber."]]]]], ["type": "turn/end", "seq": 33, "data": ["reason": ["kind": "completed"]]]]
        XCTAssertEqual(chatApprovals(kept)?.items.map(\.from), [3], "a news turn keeps the older block under its own answer")
        XCTAssertNil(chatApprovals(turn(1, "a", "```onay\n\(live)\n```") + turn(10, "b", "Tamam.")), "a typed message ends a live deploy line")
        XCTAssertNil(chatApprovals(turn(1, "a", blk), from: 5), "a fork's inherited answer")
        let marker: J = ["type": "user/message", "seq": 20, "sourceEventSeqs": [11, 12, 13], "data": ["content": [], "source": ["kind": rollbackSource]]]
        XCTAssertEqual(chatApprovals(turn(1, "a", blk) + turn(10, "b", "```onay\n\(two)\n```") + [marker])?.sentences, [ask], "a withdrawn answer gives none")
        XCTAssertNil(chatApprovals(turn(1, "a", "```onay\n\("x".padding(toLength: 501, withPad: "x", startingAt: 0))\n```")), "too long: code only")
        XCTAssertEqual(chatApprovals(turn(1, "a", blk) + turn(10, "b", "```onay\nOnaylıyorum: canlı görevi iptal et.\n```"))?.sentences, [ask], "a newer block without a button does not hide the older one")
        // The client: the option guard, a subagent chat offers nothing, the words follow the Mac's language.
        let c = Client()
        c.current = "A"; c.path = ["A"]
        c.sessions = [Sess(["sessionId": "A", "projections": ["values": ["title": "A"]]])!]
        let three = turn(1, "hi", "```onay\n\(ask)\n```\n\n```onay\n\(two)\n```\n\n```onay\n\(live)\n```")
        c.replaySnapshot(three)
        XCTAssertNil(c.approvalOffer, "the fork offset is not known yet")
        c.optionsFrom = 0
        let offer = try XCTUnwrap(c.approvalOffer)
        XCTAssertEqual(offer.sentences, [ask, two, live])
        let mid = offer.items[1]
        // Without a Mac each real send throws, so a call that does not throw sent nothing.
        do { try await c.approve("A", mid); XCTFail("no Mac: the send fails") } catch {}
        XCTAssertEqual(c.approvalOffer, offer, "a failed send keeps the buttons")
        try await c.approve("A", Approval(from: mid.from, sentence: "Onaylıyorum: başka bir şey.", key: mid.key, until: mid.until)) // not a sentence of the chat
        try await c.approve("A", Approval(from: 99, sentence: mid.sentence, key: mid.key, until: mid.until)) // not the answer that waits now
        try await c.approve("B", mid) // another chat on screen than the tap's
        c.optionBusy = ["A"]; try await c.approve("A", mid); c.optionBusy = [] // a send of this chat runs
        XCTAssertTrue(c.optionBusy.isEmpty)
        c.noteApproved("A", mid)
        XCTAssertEqual(c.approvalOffer?.sentences, [ask, live], "one sent: the other two stay")
        try await c.approve("A", mid) // sent before: never twice
        c.running = true; XCTAssertEqual(c.approvalOffer?.sentences, [ask, live], "also while the chat runs"); c.running = false
        let again = Client()
        again.current = "A"; again.path = ["A"]; again.sessions = c.sessions; again.replaySnapshot(three); again.optionsFrom = 0
        XCTAssertEqual(again.approvalOffer?.sentences, [ask, live], "a new start does not offer the sent one again")
        c.replaySnapshot(three + turn(10, "Rapor nerede?", "Klasörde."))
        XCTAssertEqual(c.approvalOffer?.sentences, [ask], "a typed message ends the live deploy line only")
        c.replaySnapshot(three + turn(10, two, "Bitti.\n\n```onay\n\(two)\n```"))
        XCTAssertEqual(c.approvalOffer?.items.map(\.from), [12, 3, 3], "asked again after the send: a new approval, and a tap on one keeps the live deploy line")
        let demo2 = "CANLI DEPLOY DEMO 54e0a07e ŞİMDİ", shop = "CANLI DEPLOY SHOP 15c101d7 ŞİMDİ"
        c.replaySnapshot(turn(20, "canlı", "```onay\n\(live)\n```\n\n```onay\n\(demo2)\n```\n\n```onay\n\(shop)\n```"))
        let deploys = try XCTUnwrap(c.approvalOffer); XCTAssertEqual(deploys.sentences, [live, demo2, shop])
        c.noteApproved("A", deploys.items[1])
        XCTAssertEqual(c.approvalOffer?.sentences, [shop], "a sent live deploy line takes the other line for its product with it")
        c.sessions = [Sess(["sessionId": "A", "parentSessionId": "P", "origin": "subagent"])!]
        XCTAssertNil(c.approvalOffer)
        // The work moved to another chat (the Mac's rollback route, `moved`): the approvals up to then leave, a newer one stays.
        let m = Client(), start = Date().timeIntervalSince1970 * 1000 - 7_200_000
        let timed = { (events: [J], ms: Double) in events.map { $0.merging(["time": ms]) { $1 } } }
        m.current = "M"; m.path = ["M"]; m.sessions = [Sess(["sessionId": "M", "projections": ["values": ["title": "M"]]])!]
        m.replaySnapshot(timed(turn(1, "a", blk), start)); m.optionsFrom = 0; m.plus = ["rollback"]
        let old = try XCTUnwrap(m.approvalOffer?.items.first)
        m.noteMoved(nil); m.noteMoved(0); m.noteMoved(start - 1); XCTAssertEqual(m.approvalOffer?.items, [old], "no move, an older Mac, or a move before the answer")
        do { try await m.approve("M", old); XCTFail("no Mac: the send fails") } catch {} // a Mac that does not answer never blocks the send
        m.noteMoved(Date().timeIntervalSince1970 * 1000 + 3_600_000); XCTAssertEqual(m.approvalOffer?.items, [old], "a move that is still to come: the clock went back")
        m.noteMoved(start + 1000); XCTAssertNil(m.approvalOffer)
        try await m.approve("M", old) // from before the move: nothing is sent
        m.noteMoved(start - 1); XCTAssertNil(m.approvalOffer, "the newest move stays")
        m.replaySnapshot(timed(turn(1, "a", blk), start) + timed(turn(10, "b", "```onay\n\(two)\n```"), start + 2000))
        XCTAssertEqual(m.approvalOffer?.sentences, [two], "an answer after the move")
        m.current = nil; m.follow("N"); XCTAssertNil(m.movedAt, "another chat starts without a move")
        XCTAssertEqual(approveWords(macLang: "tr").button, "Onayla"); XCTAssertEqual(approveWords(macLang: "en-US", phone: "tr").button, "Approve")
        XCTAssertEqual(approveWords(macLang: nil, phone: "tr-TR").button, "Onayla", "an older Mac: the phone's language")
        XCTAssertEqual(assistantName, "Damon")
    }

    /// The Damon chat with a waiting approval (made-up data, Turkish words): a smoke test that the screen draws with the
    /// offer. test/tether-status.test.mjs guards that no card deck shows and that the Damon chat passes the approval to its
    /// rows (the Onayla button under the reply). With SHOT_DIR set (run with TEST_RUNNER_SHOT_DIR=<dir>,
    /// TEST_RUNNER_SHOT_NAME=<file>), it writes the whole screen as a PNG.
    @MainActor func testDamonChatScreen() throws {
        let c = Client(), strings = uiStrings
        c.macLang = "tr"; defer { c.macLang = nil; uiStrings = strings }
        c.plus = ["assistant-todos", "assistant-status"]; c.setAssistantIdForTest("damon")
        c.sessions = [Sess(["sessionId": "damon", "projections": ["values": ["title": "Damon"]]])!]
        c.state = .connected; c.current = "damon"; c.path = ["damon"]
        let ask = "Onaylıyorum: acme-web dalını main'e al ve push et, canlı değil."
        c.replaySnapshot(turn(1, "Bugün ne var?", "**Sabah özeti hazır.** İki iş bitti, biri sürüyor.\n\nRapor klasöre kaydedildi.")
            + turn(10, "acme-web testleri ne durumda?", "**acme-web testleri geçti.** Dal main'e alınmaya hazır.\n\nSenden: test sunucusunda Gerekli Tarih alanını aç.\n\n> [!DETAILS] Test çıktısı\n> 412 test geçti, 0 hata.")
            + turn(20, "Tamam, main'e al.", "**Birleştirme için onayın gerekiyor.** Testler yeşil.\n\n```onay\n\(ask)\n```\n\n---\n\n**Gece yedeği tamam.** Yedek 02:10'da alındı; senden bir şey gerekmiyor.\n"))
        c.optionsFrom = 0
        XCTAssertEqual(c.approvalOffer?.sentences, [ask])
        // The transcript order only (the oldest reply first); the screenshot below shows the cards.
        XCTAssertEqual(botLines(c.transcript).filter { $0.kind == .assistant }.compactMap(\.seq), [3, 12, 22])
        // Read marks (SHOT_STATE=read): the first view read up to the first reply; the newest topic card is read, so the
        // other topic of the same reply and the reply before it are New.
        if ProcessInfo.processInfo.environment["SHOT_STATE"] == "read" { c.replyMarks["damon"] = ReplyMark(floor: 3, read: ["22:1"]) }
        // Load earlier (SHOT_STATE=pages): 12 short replies; the chat shows the newest 8, the button is above them.
        if ProcessInfo.processInfo.environment["SHOT_STATE"] == "pages" {
            c.replaySnapshot((1...12).flatMap { n in turn(100 + n * 10, "Soru \(n)", "**Yanıt \(n).** Kısa bir güncelleme.") })
            c.replyMarks["damon"] = ReplyMark(floor: 999, read: [])
            XCTAssertEqual(replyPage(replyCards(botLines(c.transcript))).older, true, "Load earlier shows")
        }
        // Images (SHOT_STATE=images): a reply with two images that the Mac gives and one that it refuses (its alt text shows).
        if ProcessInfo.processInfo.environment["SHOT_STATE"] == "images" {
            c.replaySnapshot(turn(1, "Kart nasıl görünüyor?", "**İki ekran görüntüsü.** Örnek kartın önceki ve sonraki hâli.\n\n![İlk görünüm](<resim/ilk görünüm.png>)\n![Bir tıklamadan sonra](<resim/sonra.png>)\n\n---\n\n**Kapalı klasör.** Mac bu görüntüyü vermez; kart alt metni gösterir.\n\n![Gizli klasördeki görüntü](</Users/demo/Gizli/plan.png>)"))
            c.replyMarks["damon"] = ReplyMark(floor: 999, read: [])
            c.plus.insert("reply-image")
            let shot = { (top: UIColor, band: UIColor) in
                UIGraphicsImageRenderer(size: CGSize(width: 480, height: 270), format: { let f = UIGraphicsImageRendererFormat(); f.scale = 1; return f }()).image { ctx in
                    top.setFill(); ctx.fill(CGRect(x: 0, y: 0, width: 480, height: 270)); band.setFill(); ctx.fill(CGRect(x: 0, y: 90, width: 480, height: 90))
                }.pngData()!
            }
            XCTAssertEqual(replyImages(c.transcript.last { $0.kind == .assistant }?.text ?? "").count, 3)
            c.setReplyImagesForTest(seq: 3, [0: shot(UIColor(red: 0.92, green: 0.94, blue: 0.98, alpha: 1), .systemBlue), 1: shot(UIColor(red: 0.94, green: 0.98, blue: 0.94, alpha: 1), .systemGreen)])
        }
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        if ProcessInfo.processInfo.environment["SHOT_STATE"] == "images" { w.frame = CGRect(x: 0, y: 0, width: w.bounds.width, height: 1400) }
        // Load earlier sits above the newest page: a tall window shows the page and the button in one picture.
        if ProcessInfo.processInfo.environment["SHOT_STATE"] == "pages" { w.frame = CGRect(x: 0, y: 0, width: w.bounds.width, height: 2300) }
        w.rootViewController = UIHostingController(rootView: NavigationStack { ConversationView() }.environmentObject(c).environment(\.locale, Locale(identifier: "tr_TR")))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(2))
        // ponytail: a unit test gets no accessibility tree from SwiftUI, so it cannot read the button; the screenshot shows it.
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { return }
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        let name = ProcessInfo.processInfo.environment["SHOT_NAME"] ?? "tether-damon.png"
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(name))
    }

    /// 2026-12-15: iOS killed Tether (0x8BADF00D, main thread in `scrollTo` from the transcript's onScrollGeometryChange)
    /// after a tap on a step row of a long running chat. Here: a long chat with large tool outputs and a running turn, and
    /// rows that grow with an animation while the chat follows its end. The old code hung here as on the iPhone (the main
    /// thread in the same scrollTo for 10 s); the main thread must come back, and the chat must still rest at its end.
    /// With SHOT_DIR set (TEST_RUNNER_SHOT_DIR, TEST_RUNNER_SHOT_NAME), it writes the screen as a PNG.
    @MainActor func testFollowingChatStaysResponsive() throws {
        let c = Client()
        c.sessions = [Sess(["sessionId": "work", "projections": ["values": ["title": "Work"]]])!]
        c.state = .connected; c.current = "work"; c.path = ["work"]
        let big = String(repeating: "line of output 0123456789\n", count: 40)
        let call = { (s: Int) -> [J] in
            [["type": "tool/call", "seq": s, "data": ["callId": "c\(s)", "name": "bash", "arguments": ["command": "npm test -- part \(s)"]]],
             ["type": "tool/result", "seq": s + 1, "data": ["message": ["toolCallId": "c\(s)", "content": [["type": "text", "text": big]]]]]]
        }
        let say = { (s: Int, text: String) -> J in ["type": "assistant/message", "seq": s, "data": ["message": ["content": [["type": "text", "text": text]]]]] }
        let words = String(repeating: "Some words of the answer. ", count: 30)
        // Turns with no end: none folds, so the lazy list holds every row (user, step group, answer).
        var events: [J] = []
        for t in 0..<150 {
            let s = 1000 * t
            events += turn(s, "Question \(t)", nil, end: nil)
            events.append(["type": "assistant/message", "seq": s + 2, "data": ["message": ["content": [["type": "reasoning", "text": String(repeating: "Thinking about it. ", count: 80)]]]]])
            for k in 0..<6 { events += call(s + 10 + k * 2) }
            events.append(say(s + 30, "Answer \(t).\n\n" + words))
        }
        events += turn(900_000, "Now fix it.", nil, end: nil)
        events.append(["type": "assistant/message", "seq": 900_002, "data": ["message": ["content": [["type": "reasoning", "text": "Analyzing."]]]]])
        c.replaySnapshot(events)
        XCTAssertTrue(c.running)
        XCTAssertGreaterThan(chatRows(c.transcript, open: [], running: true).count, 400)
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        w.rootViewController = UIHostingController(rootView: NavigationStack { ConversationView() }.environmentObject(c))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(1.5))
        // A hung main thread never comes back to the test: a watchdog thread ends the run after 5 s (half of iOS's limit;
        // a Debug build on a busy Mac draws this long chat in 1-2 s per burst). It ends with the test, also mid-check.
        let done = DispatchSemaphore(value: 0)
        Thread.detachNewThread {
            while done.wait(timeout: .now() + 0.5) == .timedOut {
                let alive = DispatchSemaphore(value: 0)
                DispatchQueue.main.async { alive.signal() }
                if alive.wait(timeout: .now() + 5) == .timedOut {
                    if done.wait(timeout: .now()) == .success { return }
                    fatalError("the main thread hung for 5 s: iOS kills the app at 10 s")
                }
            }
        }
        defer { done.signal() }
        // A tap that opens a group grows the end of the chat with an animation; a streamed reply grows it per token. Rows of
        // very different heights keep the lazy list's estimates moving.
        c.streamFrame(["type": "start"])
        for i in 0..<60 {
            withAnimation(.snappy) {
                c.apply(say(950_000 + i, i % 3 == 0 ? String(repeating: "A long part of the reply. ", count: 120) : "Short."))
                c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": String(repeating: "More text. ", count: 15)]])
            }
            RunLoop.main.run(until: Date().addingTimeInterval(0.03))
        }
        RunLoop.main.run(until: Date().addingTimeInterval(1))
        // The chat still follows: the scroll comes to rest at the end ("end" sits above the list's 12 pt bottom padding).
        func scrollView(_ v: UIView) -> UIScrollView? {
            if let s = v as? UIScrollView, s.contentSize.height > 10_000 { return s }
            return v.subviews.lazy.compactMap(scrollView).first
        }
        let sv = try XCTUnwrap(scrollView(w))
        var last = -1.0, still = 0
        for _ in 0..<40 where still < 4 {
            still = abs(sv.contentOffset.y - last) < 1 ? still + 1 : 0
            last = sv.contentOffset.y
            RunLoop.main.run(until: Date().addingTimeInterval(0.25))
        }
        XCTAssertEqual(still, 4, "the scroll came to rest")
        XCTAssertLessThan(sv.contentSize.height + sv.adjustedContentInset.bottom - sv.bounds.height - sv.contentOffset.y, 14, "the chat sits at its end")
        // A reply that streams on keeps the end in view (the simulator showed a gap of about 0 pt after each token).
        for _ in 0..<5 {
            withAnimation(.snappy) { c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": String(repeating: "Token. ", count: 30)]]) }
            RunLoop.main.run(until: Date().addingTimeInterval(0.3))
            XCTAssertLessThan(abs(sv.contentSize.height + sv.adjustedContentInset.bottom - sv.bounds.height - sv.contentOffset.y), 14, "a streamed reply keeps the end in view")
        }
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { return }
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(ProcessInfo.processInfo.environment["SHOT_NAME"] ?? "tether-follow.png"))
    }

    /// A Damon turn whose every text is `[quiet]` shows nothing (2026-11-27): no card, no tool row, and no live text while
    /// `[quiet]` streams (liveReply, LiveTail's row); a text before `[quiet]` (an Auto review denial with a tool call) stays a
    /// card. With SHOT_DIR set
    /// (TEST_RUNNER_SHOT_DIR, TEST_RUNNER_SHOT_NAME), it writes the screen as a PNG.
    @MainActor func testDamonQuietTurnScreen() throws {
        let c = Client(), strings = uiStrings
        c.macLang = "tr"; defer { c.macLang = nil; uiStrings = strings }
        c.plus = ["assistant-todos", "assistant-status"]; c.setAssistantIdForTest("damon")
        c.sessions = [Sess(["sessionId": "damon", "projections": ["values": ["title": "Damon"]]])!]
        c.state = .connected; c.current = "damon"; c.path = ["damon"]
        let say = { (seq: Int, text: String, tool: Bool) -> [J] in
            var e: [J] = [["type": "assistant/message", "seq": seq, "time": 1_764_140_000_000 + seq * 60_000, "data": ["message": ["content": [["type": "text", "text": text]] + (tool ? [["type": "tool-call", "id": "c\(seq)", "name": "bash"]] : [])]]]]
            if tool { e.append(["type": "tool/call", "seq": seq + 1, "data": ["callId": "c\(seq)", "name": "bash", "arguments": ["command": "ls"]]]) }
            return e
        }
        let deny = "Auto review bash çağrısını reddetti: neden canlı sunucuya yazmasıydı."
        c.replaySnapshot(turn(1, "Bugün ne var?", "**Sabah özeti hazır.** İki iş bitti.")
            + [["type": "turn/start", "seq": 10, "data": J()]] + say(11, "[quiet]", true) + say(13, " [QUIET]\n", false) + [["type": "turn/end", "seq": 14, "data": ["reason": ["kind": "completed"]]]]
            + [["type": "turn/start", "seq": 20, "data": J()]] + say(21, "Kopyalıyorum, alt ajana verdim.", true)
            + [["type": "tool/result", "seq": 23, "data": ["message": ["toolCallId": "c21", "isError": true, "content": [["type": "text", "text": "Error: Auto review rejected tool \"bash\"; its body was not executed"]]]]]]
            + say(24, deny, true) + say(26, "\n[quiet] ", false) + [["type": "turn/end", "seq": 27, "data": ["reason": ["kind": "completed"]]]]
            + [["type": "turn/start", "seq": 30, "data": J()]])
        c.streamFrame(["type": "start"]); c.streamFrame(["type": "chunk", "chunk": ["type": "text-delta", "text": "[quiet]"]])
        XCTAssertEqual(botLines(c.transcript).filter { $0.kind == .assistant }.map(\.text), ["**Sabah özeti hazır.** İki iş bitti.", deny])
        XCTAssertEqual(botLines(c.transcript).filter { $0.kind == .tool }.count, 0, "no tool row")
        // The live row: `[quiet]` and each start of it show nothing; a real reply (also one that starts with `[`) shows.
        for t in ["[quiet]", " [QUIET]\n", "[qu", "[", "  "] { XCTAssertTrue(quietStart(t), t) }
        for t in ["[quiet]\nThe audit found 2 issues.", "[x]", "Bakıyorum.", "[quiet] ok"] { XCTAssertFalse(quietStart(t), t) }
        // LiveTail's row (liveReply): empty for `[quiet]` in the Damon chat; a real reply, another chat and the switch off show it.
        XCTAssertEqual(c.liveReply(" [quiet]"), ""); XCTAssertEqual(c.liveReply("Bakıyorum."), "Bakıyorum.")
        c.assistantMessagesOnly = false; XCTAssertEqual(c.liveReply("[quiet]"), "[quiet]", "Assistant messages only off"); c.assistantMessagesOnly = true
        c.current = "other"; XCTAssertEqual(c.liveReply("[quiet]"), "[quiet]", "another chat"); c.current = "damon"
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        w.rootViewController = UIHostingController(rootView: NavigationStack { ConversationView() }.environmentObject(c).environment(\.locale, Locale(identifier: "tr_TR")))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(2))
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { return }
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(ProcessInfo.processInfo.environment["SHOT_NAME"] ?? "tether-damon-quiet.png"))
    }

    /// Duplicate cards (2026-11-27, made-up data, Turkish words): a reply that a DSH quit cut, the resumed reply, and a
    /// result line next to a tool call in a turn that ends with `[quiet]`. It also checks botLines and replyCards on this
    /// replay (more in testCutTextIsNoCard and testHushedTurnsMatchTheMac). With SHOT_DIR set (TEST_RUNNER_SHOT_DIR, TEST_RUNNER_SHOT_NAME),
    /// it writes the screen as a PNG.
    @MainActor func testDuplicateCardScreen() throws {
        let c = Client(), strings = uiStrings
        c.macLang = "tr"; defer { c.macLang = nil; uiStrings = strings }
        c.plus = ["assistant-todos", "assistant-status"]; c.setAssistantIdForTest("damon")
        c.sessions = [Sess(["sessionId": "damon", "projections": ["values": ["title": "Damon"]]])!]
        c.state = .connected; c.current = "damon"; c.path = ["damon"]
        let say = { (seq: Int, text: String, tool: Bool, cut: Bool) -> [J] in
            var e: [J] = [["type": "assistant/message", "seq": seq, "time": 1_764_140_000_000 + seq * 60_000, "data": ["interrupted": cut, "message": ["content": [["type": "text", "text": text]] + (tool ? [["type": "tool-call", "id": "c\(seq)", "name": "bash"]] : [])]]]]
            if tool { e.append(["type": "tool/call", "seq": seq + 1, "data": ["callId": "c\(seq)", "name": "bash", "arguments": ["command": "ls"]]]) }
            return e
        }
        let start = { (seq: Int, kind: String, text: String) -> [J] in [["type": "turn/start", "seq": seq, "data": J()], ["type": "user/message", "seq": seq + 1, "data": ["content": text, "source": ["kind": kind]]]] }
        let end = { (seq: Int, kind: String) -> J in ["type": "turn/end", "seq": seq, "data": ["reason": ["kind": kind]]] }
        c.replaySnapshot(turn(1, "Bugün ne var?", "**Sabah özeti hazır.** İki iş bitti.")
            + start(10, "user", "acme-web yedeği ne durumda?") + say(12, "**acme-web yedeği bitti.** Yedek 02:10'da alın", false, true) + [end(13, "aborted")]
            + start(20, "composer-plus-resume", "Continue.") + say(22, "**acme-web yedeği bitti.** Yedek 02:10'da alındı; senden bir şey gerekmiyor.", false, false) + [end(23, "completed")]
            + start(30, "composer-plus-assistant-news", "news") + say(32, "[quiet]", true, false) + say(34, "**Mail gönderildi.** Haftalık rapor Ayşe'ye gitti.", true, false)
            + say(36, "[quiet]", false, false) + [end(37, "completed")])
        // Review 2: a real replay with tool calls and a cut text through botLines: the cut text is a row, not a card.
        let lines = botLines(c.transcript)
        XCTAssertEqual(lines.filter { $0.kind == .assistant }.compactMap(\.seq), [3, 12, 22, 34], "the cut text stays as a row")
        XCTAssertEqual(lines.filter(\.interrupted).compactMap(\.seq), [12])
        XCTAssertEqual(replyCards(lines).map(\.id), ["3", "22", "34"], "one card for the resumed reply, one for the result line")
        c.replyMarks["damon"] = ReplyMark(floor: 3, read: [])
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene)
        defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        w.rootViewController = UIHostingController(rootView: NavigationStack { ConversationView() }.environmentObject(c).environment(\.locale, Locale(identifier: "tr_TR")))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(2))
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { return }
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(ProcessInfo.processInfo.environment["SHOT_NAME"] ?? "tether-cift-kart.png"))
    }

    /// Damon reply cards: the title and the For you line as client.js replyParts (test/fixtures/reply-titles.json); the
    /// card's body keeps the rest (the Approve and option buttons read the whole reply).
    func testReplyTitleMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/reply-titles.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])?["cases"] as? [[String: String]])
        XCTAssertGreaterThan(cases.count, 15)
        for c in cases {
            let h = replyHead(c["text"]!)
            XCTAssertEqual(h.title, c["title"], c["name"]!); XCTAssertEqual(h.forYou, c["forYou"], c["name"]!)
        }
        let h = replyHead("**Hazır.** Testler geçti.\n\nSenden: portu aç.\n\n```onay\nOnaylıyorum: dal main'e alınsın, canlı değil.\n```\n\n**Seçenekler:**\n1. Hemen\n2. Yarın")
        XCTAssertEqual(h.title, "Hazır."); XCTAssertEqual(h.forYou, "portu aç.")
        XCTAssertTrue(h.body.hasPrefix("Testler geçti."), h.body); XCTAssertFalse(h.body.contains("Senden"))
        XCTAssertTrue(h.body.contains("```onay"), "the block stays for the button")
        XCTAssertFalse(h.body.contains("2. Yarın"), "the options are the card's buttons or its plain list, as on the Mac")
        XCTAssertEqual(h.options.map(\.label), ["Hemen", "Yarın"])
    }

    /// Damon reply cards: the read marks and Load earlier as client.js markReplies, replyUnread and replyPage
    /// (test/fixtures/reply-read.json; a read id is text on the phone).
    func testReplyReadMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/reply-read.json")
        let table = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)
        let id = { (v: Any) in (v as? NSNumber).map { "\($0.intValue)" } ?? v as! String }
        let mark = { (v: Any?) in (v as? J).map { ReplyMark(floor: ($0["floor"] as! NSNumber).intValue, read: ($0["read"] as! [Any]).map(id)) } }
        let card = { (v: J) in ReplyCardID(seq: (v["seq"] as! NSNumber).intValue, id: id(v["id"]!)) }
        for c in try XCTUnwrap(table["read"] as? [J]) {
            let got = markReplies(mark(c["mark"])!, (c["ids"] as! [Any]).map(id), (c["cards"] as! [J]).map(card))
            XCTAssertEqual(got, mark(c["want"]), c["name"] as! String)
        }
        for c in try XCTUnwrap(table["unread"] as? [J]) { XCTAssertEqual(replyUnread(mark(c["mark"]), card(c["card"] as! J)), c["want"] as? Bool, c["name"] as! String) }
        for c in try XCTUnwrap(table["pages"] as? [J]) {
            let seqs = (c["seqs"] as! [NSNumber]).map(\.intValue), un = Set((c["unread"] as! [NSNumber]).map(\.intValue))
            let p = replyPage(seqs.map { ReplyCardID(seq: $0, id: "\($0)") }, floor: (c["floor"] as? NSNumber)?.intValue, unread: { un.contains($0.seq) }, max: replyMax)
            let w = c["want"] as! J, name = c["name"] as! String
            if let cut = w["cut"] as? NSNumber { XCTAssertEqual(p.cut, cut.intValue, name); XCTAssertEqual(seqs.filter { $0 >= p.cut }.count, (w["shown"] as! NSNumber).intValue, name) }
            XCTAssertEqual([p.held, p.older], [w["held"] as! Bool, w["older"] as! Bool], name)
            XCTAssertEqual(p.next, (w["next"] as? NSNumber)?.intValue, name); XCTAssertEqual(p.more, (w["more"] as! NSNumber).intValue, name)
        }
        // The phone has no 40 cap (it pages on through dsh's history): 45 replies, every page reaches the oldest.
        let many = (956...1000).map { ReplyCardID(seq: $0, id: "\($0)") }
        var p = replyPage(many); while p.older { p = replyPage(many, floor: p.next) }
        XCTAssertEqual([p.cut, p.more], [956, 0])
        // A split reply: one card per topic, each with its own read id; an error line has its seq.
        XCTAssertEqual(replyCardIDs(seq: 20, parts: 2).map(\.id), ["20:0", "20:1"]); XCTAssertEqual(replyCardIDs(seq: 20, parts: 1).map(\.id), ["20"])
        XCTAssertEqual(replyCards([Line(kind: .assistant, text: "A\n\n---\n\nB", seq: 5), Line(kind: .assistant, text: "[quiet]", seq: 7), Line(kind: .error, text: "x", seq: 9)]).map(\.id), ["5:0", "5:1", "9"])
        // Assistant messages only off: a folded turn shows only its answer, so its other texts are no cards (review 3).
        let t = [Line(kind: .user, text: "q", seq: 1), Line(kind: .assistant, text: "looking", seq: 2), Line(kind: .tool, text: "ls", seq: 3),
                 Line(kind: .assistant, text: "done", seq: 4), Line(kind: .turn, text: "", seq: 5)]
        XCTAssertEqual(replyCards(chatRows(t, open: [], running: false)).map(\.id), ["4"], "folded: only the answer")
        XCTAssertEqual(replyCards(chatRows(t, open: [t[4].id], running: false)).map(\.id), ["2", "4"], "opened: every text")
    }

    /// Load earlier: the rows of the shown page start with the question and steps before the first shown card.
    func testRowsFromCut() {
        let l = [Line(kind: .user, text: "q1", seq: 1), Line(kind: .assistant, text: "a1", seq: 3), Line(kind: .user, text: "q2", seq: 4), Line(kind: .assistant, text: "a2", seq: 6)]
        let rows = chatRows(l, open: [], running: false)
        XCTAssertEqual(rowsFrom(rows, cut: 6).map(\.id), [l[2].id, l[3].id], "the question before the card stays")
        XCTAssertEqual(rowsFrom(rows, cut: 0).count, 4); XCTAssertEqual(rowsFrom(rows, cut: 99).count, 4, "no card at or after the cut: all rows")
        // Review 4: an opened turn (Assistant messages only off) keeps its question, summary row and earlier texts.
        let t = [Line(kind: .user, text: "q0", seq: 1), Line(kind: .assistant, text: "a0", seq: 2), Line(kind: .turn, text: "", seq: 3),
                 Line(kind: .user, text: "q1", seq: 4), Line(kind: .assistant, text: "i1", seq: 5), Line(kind: .tool, text: "ls", seq: 6),
                 Line(kind: .assistant, text: "r1", seq: 7), Line(kind: .turn, text: "", seq: 8)]
        XCTAssertEqual(rowsFrom(chatRows(t, open: [t[7].id], running: false), cut: 7).first?.id, t[3].id, "opened: from the question")
        XCTAssertEqual(rowsFrom(chatRows(t, open: [], running: false), cut: 7).map(\.id), [t[3].id, t[7].id, t[6].id], "folded: question, summary, answer")
        // Review 5: an opened turn with 12 texts shows them all from its summary row, so Load earlier counts from the
        // oldest card that shows (UI.swift `more`): nothing more to load in this turn, then the turn before it.
        let old = [Line(kind: .user, text: "q0", seq: 1), Line(kind: .assistant, text: "a0", seq: 2), Line(kind: .turn, text: "", seq: 3)]
        let long = old + [Line(kind: .user, text: "q", seq: 10)] + (11...22).map { Line(kind: .assistant, text: "c\($0)", seq: $0) } + [Line(kind: .turn, text: "", seq: 23)]
        let all = chatRows(long, open: [long.last!.id], running: false), cards = replyCards(all)
        let page = replyPage(cards), shown = rowsFrom(all, cut: page.cut)
        XCTAssertEqual([page.cut, firstCardSeq(shown)], [15, 11], "the page starts at the turn's first text")
        let more = replyPage(cards, floor: firstCardSeq(shown))
        XCTAssertEqual([more.older, more.next == 2], [true, true], "the next tap brings the turn before it")
        XCTAssertEqual(rowsFrom(all, cut: more.next!).first?.id, old[0].id)
        // Review 6: the opened turn is the oldest one, below 8 newer turns: after one tap it shows whole and nothing older
        // is left (the button hides, and VoiceOver's last-tap focus counts the same way).
        var newer: [Line] = []
        for n in 0..<8 { newer += [Line(kind: .user, text: "q", seq: 30 + n * 3), Line(kind: .assistant, text: "a", seq: 31 + n * 3), Line(kind: .turn, text: "", seq: 32 + n * 3)] }
        let only = Array(long.dropFirst(3)) + newer, rows2 = chatRows(only, open: [only[13].id], running: false), cards2 = replyCards(rows2)
        let p2 = replyPage(cards2, floor: firstCardSeq(rowsFrom(rows2, cut: replyPage(cards2).cut)))
        XCTAssertEqual(p2.older, true, "the first page shows only the 8 newer turns")
        XCTAssertEqual(replyPage(cards2, floor: firstCardSeq(rowsFrom(rows2, cut: p2.next!))).older, false, "after one tap: the whole turn, nothing older")
    }

    /// Options only as buttons: the answer keeps its heading and loses the numbered list; a card's options leave its body.
    func testOptionListHidden() {
        XCTAssertEqual(dropOptionList("Done.\n\n## Options\n1. Merge it\n2. Add a test (recommended)\n   with a fixture"), "Done.\n\n## Options")
        XCTAssertEqual(dropOptionList("Plain text."), "Plain text.")
        let h = replyHead("**Hazır.** Bitti.\n\n**Seçenekler:**\n1. Hemen\n2. Yarın")
        XCTAssertEqual(h.options.map(\.label), ["Hemen", "Yarın"]); XCTAssertEqual(h.body, "Bitti.")
    }

    /// Damon reply cards: one card per topic, the parts between `---` lines as client.js replySections
    /// (test/fixtures/reply-sections.json).
    func testReplySectionsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/reply-sections.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])?["cases"] as? [[String: Any]])
        XCTAssertGreaterThan(cases.count, 10)
        for c in cases { XCTAssertEqual(replySections(c["text"] as! String), c["parts"] as? [String], c["name"] as! String) }
    }

    /// Reply images: the same list as index.js `replyImages` (test/fixtures/reply-images.json): the phone asks the Mac for
    /// image i of it. A line shows its images under its text, not the images in a code span.
    @MainActor func testReplyImagesMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/reply-images.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])?["cases"] as? [[String: Any]])
        XCTAssertGreaterThan(cases.count, 5)
        for c in cases {
            let want = (c["images"] as? [[String: String]] ?? []).map { ReplyImage(alt: $0["alt"]!, dest: $0["dest"]!) }
            XCTAssertEqual(replyImages(c["text"] as! String), want, c["name"] as! String)
        }
        let l = lineImages("Bak: ![a](</x y.png>) ve `![k](/k.png)` sonra ![b](b.gif)")
        XCTAssertEqual(l.images, [ReplyImage(alt: "a", dest: "/x y.png"), ReplyImage(alt: "b", dest: "b.gif")])
        XCTAssertEqual(l.rest, "Bak:  ve `![k](/k.png)` sonra ")
        XCTAssertEqual(lineImages("Düz metin.").images, [])
        XCTAssertTrue(hasImage("a ![x](y)")); XCTAssertFalse(hasImage("`![x](y)`")); XCTAssertFalse(hasImage("Bitti!`npm test`[log](u)"))
        // Security review 5: a combining mark after "![" makes "[" and the mark one grapheme; the Mac (UTF-16) still sees
        // the image, so the phone must too.
        XCTAssertEqual(lineImages("![\u{301}a](/a.png)").images, [ReplyImage(alt: "\u{301}a", dest: "/a.png")]); XCTAssertTrue(hasImage("![\u{301}a](/a.png)"))
        // Security review 2: a long run of "![" parses in linear time (it froze the main thread before).
        let long = "![a](/a.png)\n" + String(repeating: "![", count: 32768), at = Date()
        XCTAssertEqual(replyImages(long).count, 1); XCTAssertEqual(lineImages(String(repeating: "![", count: 32768)).images.count, 0)
        XCTAssertLessThan(Date().timeIntervalSince(at), 0.5)
        // Security review 3: the "only a mark" check of a card line is linear on a long run of spaces.
        XCTAssertEqual(["", "  ", "-", "> ", "12. ", "3)", " x", "- x", "--"].map(markOnly), [true, true, true, true, true, true, false, false, false])
        let spaces = String(repeating: " ", count: 20000) + "x", at2 = Date()
        XCTAssertFalse(markOnly(spaces)); XCTAssertLessThan(Date().timeIntervalSince(at2), 0.5)
        // Security review 4: a long line of growing backtick runs (code-span regex: 1.24 s for 181k characters) stays fast.
        let ticks = (1...600).map { String(repeating: "`", count: $0) + "a" }.joined(), at3 = Date()
        XCTAssertEqual(lineImages(ticks + " ![a](/a.png)").images, [ReplyImage(alt: "a", dest: "/a.png")])
        XCTAssertTrue(hasImage(ticks + " ![a](/a.png)")); XCTAssertEqual(lineImages(ticks).images, []); XCTAssertFalse(hasImage(ticks))
        XCTAssertLessThan(Date().timeIntervalSince(at3), 0.5)
        // An image that dsh split across two text blocks (dsh-llm BlockAssembler keeps each text block of the model as it is):
        // the Host joins the blocks with nothing (index.js textBlocks), the row text with a line break. Image i is the same.
        let c = Client()
        let split: [J] = [["type": "text", "text": "Önce ![a](/a.png) sonra ![b"], ["type": "text", "text": "](/b.png) ve ![c](/c.png)"]]
        c.replaySnapshot([["type": "turn/start", "seq": 1, "data": J()], ["type": "assistant/message", "seq": 2, "data": ["message": ["content": split]]], ["type": "turn/end", "seq": 3, "data": ["reason": ["kind": "completed"]]]])
        let row = try XCTUnwrap(c.transcript.last { $0.kind == .assistant })
        XCTAssertEqual(replyImages(row.text).map(\.dest), ["/a.png", "/c.png"], "the row text breaks image b")
        XCTAssertEqual(cardImageList(row).map(\.dest), ["/a.png", "/b.png", "/c.png"], "the Host's list: /c.png is image 2")
        // Review 12: a repeated text block shows once (dropRepeatedText), but the Host counts every block, so the index
        // of a later image counts the repeated block too.
        let twice: [J] = [["type": "text", "text": "![x](/x.png)"], ["type": "text", "text": "![x](/x.png)"], ["type": "text", "text": " ![y](/y.png)"]]
        c.replaySnapshot([["type": "turn/start", "seq": 1, "data": J()], ["type": "assistant/message", "seq": 2, "data": ["message": ["content": twice]]], ["type": "turn/end", "seq": 3, "data": ["reason": ["kind": "completed"]]]])
        let row2 = try XCTUnwrap(c.transcript.last { $0.kind == .assistant })
        XCTAssertEqual(row2.text, "![x](/x.png)\n ![y](/y.png)", "the repeated block shows once")
        XCTAssertEqual(cardImageList(row2).map(\.dest), ["/x.png", "/x.png", "/y.png"], "the Host's list keeps the repeated block")
        XCTAssertEqual(cardImageList(row2).firstIndex(of: ReplyImage(alt: "y", dest: "/y.png")), 2, "/y.png is image 2 on the Host")
        // ImageIO: a picture at most 1600 px; bytes that are no picture give none.
        let big = UIGraphicsImageRenderer(size: CGSize(width: 2400, height: 600), format: { let f = UIGraphicsImageRendererFormat(); f.scale = 1; return f }()).image { ctx in UIColor.systemBlue.setFill(); ctx.fill(CGRect(x: 0, y: 0, width: 2400, height: 600)) }
        let small = try XCTUnwrap(downsampled(try XCTUnwrap(big.pngData())))
        XCTAssertEqual(max(small.size.width, small.size.height) * small.scale, 1600)
        XCTAssertNil(downsampled(Data("<svg/>".utf8)))
    }

    /// Review 5: the gateway relays two images at a time and the third waits without a byte, so an image request uses only
    /// the address that worked last with a long wait, never the 5 s first try of the address fallback (a second address).
    @MainActor func testReplyImageUsesOneAddress() async {
        let c = Client(), saved = c.pairings, savedFp = c.activeFp, savedPlus = c.plus
        defer { c.pairings = saved; c.activeFp = savedFp; c.plus = savedPlus; c.lastFail = nil }
        // Nothing listens on port 9: each address fails at once; lastFail lists the addresses that the request tried.
        c.pairings = [Pairing(host: "127.0.0.1", port: 9, fp: "i1", token: "t", deviceId: "d", name: "n", expiresAt: "", ts: "127.0.0.2")]
        c.activeFp = "i1"; c.plus = ["reply-image"]
        let img = await c.replyImage("damon", seq: 3, index: 0)
        XCTAssertNil(img)
        XCTAssertEqual(c.lastFail?.components(separatedBy: "\n").count, 1, "one address: \(c.lastFail ?? "nil")")
        // Review 8: only the Host's refusals and bytes that are no picture are kept; a rate limit (429) is asked again.
        XCTAssertEqual([200, 404, 413, 415, 400, 401, 403, 429, 502].filter(lastingRefusal), [200, 404, 413, 415])
    }

    /// Assistant callouts: a quote that starts with a marker is one box (its later quote lines too); [!DETAILS] keeps its
    /// summary; an unknown marker, a marker after text and a plain quote stay quotes.
    func testCallouts() {
        let parts = mdParts("Hi.\n> [!PROBLEM] The build fails.\n> - step 2\n>\n> more\nAfter.\n> [!details] Logs\n> line 1\n> plain quote\n> [!NOTE] x\n> see [!RESULT]")
        XCTAssertEqual(mdCallouts(parts), [
            .part(.line("Hi.")), .callout(kind: "problem", title: "", lines: ["The build fails.", "- step 2", "", "more"]), .part(.line("After.")),
            .callout(kind: "details", title: "Logs", lines: ["line 1", "plain quote", "[!NOTE] x", "see [!RESULT]"]),
        ])
        XCTAssertEqual(mdCallouts(mdParts("> [!NOTE] x\n> see")), [.part(.line("> [!NOTE] x")), .part(.line("> see"))], "an unknown marker: a quote")
        XCTAssertEqual(mdCallouts(mdParts("> [!RESULT]done")), [.part(.line("> [!RESULT]done"))], "a marker glued to a word")
        XCTAssertEqual(mdCallouts(mdParts("> a\n> [!RESULT] b")), [.part(.line("> a")), .part(.line("> [!RESULT] b"))], "a marker only on the first line of a quote")
        // The fences of the Approve rule: ~~~, longer fences and CRLF make the same code block (its button hides it).
        XCTAssertEqual(mdBlocks("Hi.\r\n~~~onay\r\nOk.\r\n~~~\r\nAfter").map { "\($0.code)|\($0.lang)|\($0.text)" }, ["false||Hi.", "true|onay|Ok.", "false||After"])
        XCTAssertEqual(mdBlocks("````onay\nOk.\n````").map { "\($0.code)|\($0.lang)|\($0.text)" }, ["true|onay|Ok."])
        XCTAssertEqual(mdBlocks("```\nopen").map(\.code), [true], "an open fence runs to the end")
        XCTAssertEqual(calloutLabel("approval", macLang: "tr"), "Onay gerekli"); XCTAssertEqual(calloutLabel("running", macLang: "en"), "Still running")
    }

    private func turn(_ s: Int, _ user: String, _ answer: String?, end: String? = "completed") -> [J] {
        var e: [J] = [["type": "turn/start", "seq": s, "data": J()], ["type": "user/message", "seq": s + 1, "data": ["content": user, "source": ["kind": "user"]]]]
        // In the last hour: an approval ends 24 hours after its answer.
        if let answer { e.append(["type": "assistant/message", "seq": s + 2, "time": Int(Date().timeIntervalSince1970 - 3600 + Double(s)) * 1000, "data": ["message": ["content": [["type": "reasoning", "text": "## Options\n1. secret"], ["type": "text", "text": answer]]]]]) }
        if let end { e.append(["type": "turn/end", "seq": s + 3, "data": ["reason": ["kind": end]]]) }
        return e
    }
    private let opts = "Done.\n\n## Options\n1. Merge it\n2. Add a test (recommended)\n   with a fixture"

    /// Review 2 of 2026-11-27: one message with the same text block twice reads as one text in the Approve button and the
    /// option buttons too (the Mac's answerText): a closing fence at the end of the first copy stays a closing fence.
    func testRepeatedTextBlockOffersOnce() {
        let ask = "Onaylıyorum: feature/x dalını origin'e push et."
        let blk = "Hazır.\n\n```onay\n\(ask)\n```"
        let twice = { (text: String) -> [J] in
            var t = self.turn(1, "a", nil)
            t.insert(["type": "assistant/message", "seq": 3, "data": ["message": ["content": [["type": "text", "text": text], ["type": "text", "text": text]]]]], at: 2)
            return t
        }
        XCTAssertEqual(chatApprovals(twice(blk))?.sentences, [ask], "one closed block")
        XCTAssertEqual(chatOffer(twice(opts))?.options.map(\.label), ["Merge it", "Add a test"], "one option list")
    }

    /// Which answer offers its options: the newest finished turn still in the chat, not a fork's inherited answer.
    func testChatOffer() {
        let two = turn(1, "hi", "Hi.") + turn(10, "fix it", opts)
        XCTAssertEqual(chatOffer(two)?.seq, 12); XCTAssertEqual(chatOffer(two)?.latest, 10)
        XCTAssertEqual(chatOffer(two)?.options.map(\.label), ["Merge it", "Add a test"], "reasoning is left out")
        XCTAssertEqual(chatOffer(two)?.options.last?.text, "Add a test\nwith a fixture")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + turn(10, "b", "No list.")), "an older list does not come back")
        // A hidden news turn (reply only [quiet]) keeps the answer's options; your message after the answer, a news turn
        // with text, a running or a stopped turn end them (client.js chatOffer).
        func news(_ s: Int, _ text: String?, end: String? = "completed") -> [J] {
            var e = turn(s, "", text, end: end); e[1] = ["type": "user/message", "seq": s + 1, "data": ["content": "news", "source": ["kind": "news"]]]; return e
        }
        // Only in the assistant chat (`quiet: true`, review 2): another chat has no hidden news turns.
        let kept = chatOffer(turn(1, "a", opts) + news(10, "[quiet]") + news(20, " [QUIET] "), quiet: true)
        XCTAssertEqual(kept?.seq, 3, "the old answer's seq"); XCTAssertEqual(kept?.latest, 20, "latest: the newest turn start")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + news(10, "[quiet]")), "another chat: a quiet turn ends it")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + turn(10, "b", "[quiet]"), quiet: true), "your message after the answer, then a quiet turn")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + news(10, "Fine."), quiet: true), "a news turn with text")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + news(10, "[quiet]") + news(20, nil), quiet: true), "a news turn with tools only")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + news(10, "[quiet]", end: "interrupted"), quiet: true), "a stopped news turn")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + news(10, "[quiet]", end: nil), quiet: true), "a running news turn")
        // Review 2: a text sent with a tool call in the news turn is news (quietTurnSet), also when the turn ends with [quiet].
        var loud = news(10, "[quiet]")
        loud.insert(["type": "assistant/message", "seq": 14, "data": ["message": ["content": [["type": "text", "text": "X finished."], ["type": "tool_use"]]]]], at: 2)
        XCTAssertNil(chatOffer(turn(1, "a", opts) + loud, quiet: true), "a text with a tool call ends it")
        // Review 2 (rule 9): your message after the answer, also one that went into the running news turn (a steer, a
        // user/message of the turn), ends it; withdrawn by either marker kind, it does not.
        // A news turn in log order: start 20, news 21, your steer 22, its [quiet] answer 23, end 24.
        let steered: [J] = [["type": "turn/start", "seq": 20, "data": J()],
                            ["type": "user/message", "seq": 21, "data": ["content": "news", "source": ["kind": "news"]]],
                            ["type": "user/message", "seq": 22, "data": ["content": "wait", "source": ["kind": "user"]]],
                            ["type": "assistant/message", "seq": 23, "data": ["message": ["content": [["type": "text", "text": "[quiet]"]]]]],
                            ["type": "turn/end", "seq": 24, "data": ["reason": ["kind": "completed"]]]]
        XCTAssertNil(chatOffer(turn(1, "a", opts) + steered, quiet: true), "a steered message ends it")
        for kind in [rollbackSource, "dsh-rewind"] {
            let marker: J = ["type": "user/message", "seq": 40, "sourceEventSeqs": [22], "data": ["content": [], "source": ["kind": kind]]]
            XCTAssertEqual(chatOffer(turn(1, "a", opts) + steered + [marker], quiet: true)?.seq, 3, "a withdrawn message (\(kind)): kept")
        }
        XCTAssertNil(chatOffer(turn(1, "a", opts, end: nil)), "not while the turn runs")
        XCTAssertNil(chatOffer(turn(1, "a", opts) + turn(10, "b", nil, end: nil)), "a newer running turn hides the older list")
        XCTAssertNil(chatOffer(turn(1, "a", opts, end: "interrupted")), "not a stopped turn")
        XCTAssertNil(chatOffer(turn(1, "a", nil)), "a turn without an answer")
        XCTAssertNil(chatOffer([]))
        // dsh joins the text blocks with nothing between them.
        let split: [J] = [["type": "turn/start", "seq": 1, "data": J()], ["type": "assistant/message", "seq": 2, "data": ["message": ["content": [["type": "text", "text": "## Opt"], ["type": "text", "text": "ions\n1. a"]]]]], ["type": "turn/end", "seq": 3, "data": ["reason": ["kind": "completed"]]]]
        XCTAssertEqual(chatOffer(split)?.options.map(\.label), ["a"])
        // Rule 9: both withdraw kinds; the turn before the withdrawn one offers again; /compact withdraws nothing.
        for kind in [rollbackSource, "dsh-rewind"] {
            let marker: J = ["type": "user/message", "seq": 20, "sourceEventSeqs": [11, 12, 13], "data": ["content": [], "source": ["kind": kind]]]
            let back = turn(1, "a", opts) + turn(10, "b", "## Options\n1. Revert") + [marker]
            XCTAssertEqual(chatOffer(back)?.seq, 3, kind); XCTAssertEqual(chatOffer(back)?.latest, 10, "latest counts the withdrawn turn")
        }
        let compact: J = ["type": "user/message", "seq": 20, "sourceEventSeqs": [11, 12, 13], "data": ["content": [], "source": ["kind": "compact-checkpoint"]]]
        XCTAssertEqual(chatOffer(turn(1, "a", opts) + turn(10, "b", "## Options\n1. Keep") + [compact])?.seq, 12, "/compact is not a withdraw")
        // Rule 10: a fork's inherited answer is its parent's.
        XCTAssertNil(chatOffer(turn(1, "a", opts), from: 5), "the parent's answer in a fork")
        XCTAssertEqual(chatOffer(turn(1, "a", opts) + turn(10, "b", opts), from: 5)?.seq, 12, "the fork's own answer")
    }

    /// The client: no buttons before the Mac told where the chat's own events start, not while it runs; the pick guard
    /// (a failed send keeps the offer; a picked answer stays off until a newer turn); prediction steps back.
    @MainActor func testOptionPicksClient() async throws {
        let c = Client()
        c.current = "A"; c.path = ["A"]
        c.sessions = [Sess(["sessionId": "A", "projections": ["values": ["title": "A"]]])!]
        c.replaySnapshot(turn(1, "hi", "Hi.") + turn(10, "fix it", opts))
        XCTAssertNil(c.optionOffer, "the fork offset is not known yet")
        c.optionsFrom = 0
        XCTAssertEqual(c.optionOffer?.seq, 12)
        c.running = true; XCTAssertNil(c.optionOffer, "not while the chat runs"); c.running = false
        let offer = try XCTUnwrap(c.optionOffer)
        // No Mac: the send fails; the buttons stay on, the guard is free again.
        do { try await c.pickOption(offer, 2); XCTFail("no Mac: the send fails") } catch {}
        XCTAssertTrue(c.optionsOpen("A", offer), "a failed send keeps the offer"); XCTAssertTrue(c.optionBusy.isEmpty)
        try await c.pickOption(offer, 7) // no option 7: nothing, no error
        // A picked answer stays off; a newer turn start (also a rollback of the pick) opens it again; chats are independent.
        c.optionPicked["A"] = offer
        XCTAssertNil(c.optionOffer, "picked: no buttons")
        XCTAssertFalse(c.optionsOpen("A", offer))
        XCTAssertTrue(c.optionsOpen("A", OptionOffer(seq: 12, latest: 30, options: offer.options)), "after a rollback of the pick")
        XCTAssertTrue(c.optionsOpen("B", offer), "another chat is independent")
        // While a pick of this chat runs, nothing else is sent.
        c.optionPicked["A"] = nil; c.optionBusy.insert("A")
        XCTAssertFalse(c.optionsOpen("A", offer)); XCTAssertEqual(c.optionOffer?.seq, 12, "the buttons stay (off) while the pick is sent")
        try await c.pickOption(offer, 1) // returns at once: one pick at a time
        XCTAssertEqual(c.optionBusy, ["A"])
        // A subagent chat offers nothing (as on the Mac).
        c.sessions = [Sess(["sessionId": "A", "parentSessionId": "P", "origin": "subagent"])!]
        XCTAssertNil(c.optionOffer)
    }

    /// Next waiting chat: orange (a prompt) before green (finished, unread), the longest-waiting first in each group, one
    /// entry per chat, a subagent's request in its parent chat, the chat on screen left out, ended waits forgotten.
    func testWaitingOrder() {
        let s = { (id: String, parent: String?) in Sess(parent == nil ? ["sessionId": id] : ["sessionId": id, "parentSessionId": parent!, "origin": "subagent"])! }
        let sessions = [s("a", nil), s("b", nil), s("c", nil), s("d", nil), s("k", "b")]
        let ask = { (id: String, agent: String) in Prompt(id: id, event: "approval/request", agentId: agent, request: [:]) }
        var seen: [String: Date] = [:]
        let t0 = Date(timeIntervalSince1970: 1000)
        // t0: c finished (green); t1: a asks; t2: b's subagent asks, d finished.
        _ = waitingOrder(prompts: [], finished: ["c"], sessions: sessions, open: nil, seen: &seen, now: t0)
        _ = waitingOrder(prompts: [ask("p1", "a")], finished: ["c"], sessions: sessions, open: nil, seen: &seen, now: t0 + 1)
        var r = waitingOrder(prompts: [ask("p1", "a"), ask("p2", "k")], finished: ["c", "d"], sessions: sessions, open: nil, seen: &seen, now: t0 + 2)
        XCTAssertEqual(r.map(\.id), ["a", "b", "c", "d"], "orange first (a asked first), then green (c finished first)")
        XCTAssertEqual(r.map(\.done), [false, false, true, true])
        // A newer question before an older green chat.
        r = waitingOrder(prompts: [ask("p1", "a"), ask("p9", "d")], finished: ["c"], sessions: sessions, open: nil, seen: &seen, now: t0 + 3)
        XCTAssertEqual(r.map(\.id), ["a", "d", "c"], "a newer question comes before an older green chat")
        r = waitingOrder(prompts: [ask("p1", "a"), ask("p3", "a")], finished: ["a", "c"], sessions: sessions, open: nil, seen: &seen, now: t0 + 4)
        XCTAssertEqual(r.map(\.id), ["a", "c"], "one entry per chat, orange wins")
        r = waitingOrder(prompts: [ask("p1", "a")], finished: ["c"], sessions: sessions, open: "a", seen: &seen, now: t0 + 5)
        XCTAssertEqual(r.map(\.id), ["c"], "the chat on screen is left out")
        XCTAssertEqual(r.first?.since, t0, "c keeps the time it was first seen")
        XCTAssertNil(seen["done:d"], "an ended wait is forgotten")
        XCTAssertNotNil(seen["ask:p1"], "the chat on screen still keeps its wait")
        r = waitingOrder(prompts: [ask("x", "gone")], finished: ["gone"], sessions: sessions, open: nil, seen: &seen, now: t0 + 6)
        XCTAssertTrue(r.isEmpty, "unknown chats do not count")
        // A tie keeps the given order.
        var fresh: [String: Date] = [:]
        r = waitingOrder(prompts: [ask("q2", "b"), ask("q1", "a")], finished: [], sessions: sessions, open: nil, seen: &fresh, now: t0)
        XCTAssertEqual(r.map(\.id), ["b", "a"])
    }
}

/// Branch per chat: the branch line under the chat title.
final class BranchStateTests: XCTestCase {
    func testOutsideARepoOrNoBranchIsNil() {
        XCTAssertNil(BranchState(["repo": false]))
        XCTAssertNil(BranchState(["repo": true, "branch": ""]))
        XCTAssertNil(BranchState([:]))
    }
    func testDetail() {
        XCTAssertEqual(BranchState(["repo": true, "branch": "feat/x", "upstream": "origin/feat/x", "ahead": 2, "behind": 1, "changes": 3])?.detail, "3 changes · ↑2 ↓1")
        XCTAssertEqual(BranchState(["repo": true, "branch": "feat/x", "upstream": "origin/feat/x", "ahead": 0, "behind": 0, "changes": 1])?.detail, "1 change")
        XCTAssertEqual(BranchState(["repo": true, "branch": "feat/x", "upstream": NSNull(), "changes": 0])?.detail, "not pushed")
        XCTAssertEqual(BranchState(["repo": true, "branch": "main", "upstream": "origin/main", "ahead": 0, "behind": 4, "changes": 0])?.detail, "↓4")
        XCTAssertEqual(BranchState(["repo": true, "branch": "(abc1234)", "upstream": NSNull(), "changes": 2])?.name, "(abc1234)")
        XCTAssertEqual(BranchState(["repo": true, "branch": "(abc1234)", "upstream": NSNull(), "changes": 2])?.detail, "2 changes", "a detached HEAD is not \"not pushed\"")
    }
    /// A new chat starts on "New branch" only where the Mac can make one.
    @MainActor func testNewChatStartsOnNewBranch() {
        let main: J = ["repo": true, "root": "/p/acme", "top": "/p/acme", "worktree": false, "hasCommit": true, "branch": "main"]
        XCTAssertTrue(Client.startsOnNewBranch(main))
        var older = main; older["hasCommit"] = nil
        XCTAssertTrue(Client.startsOnNewBranch(older), "a Mac without hasCommit: as before, the Mac answers at send")
        for (key, value) in [("worktree", true as Any), ("root", NSNull()), ("hasCommit", false), ("repo", false)] {
            var o = main; o[key] = value
            XCTAssertFalse(Client.startsOnNewBranch(o), key)
        }
    }
    /// The `+` menu shows New branch in every top-level chat; where the Mac cannot make a branch, it is off with the reason.
    @MainActor func testNewBranchReason() {
        let main: J = ["repo": true, "root": "/p/acme", "top": "/p/acme", "worktree": false, "hasCommit": true, "branch": "main"]
        XCTAssertNil(Client.branchUnavailable(main))
        var older = main; older["hasCommit"] = nil
        XCTAssertNil(Client.branchUnavailable(older), "a Mac without hasCommit: the Mac answers at send")
        XCTAssertEqual(Client.branchUnavailable(nil), "Checking the chat's folder…")
        XCTAssertEqual(Client.branchUnavailable(["repo": false]), "This chat's folder is not a git repository.")
        var o = main; o["hasCommit"] = false
        XCTAssertEqual(Client.branchUnavailable(o), "Make the first commit, then start a branch.")
        for (key, value) in [("worktree", true as Any), ("root", NSNull())] {
            var w = main; w[key] = value
            XCTAssertEqual(Client.branchUnavailable(w), "Start new branches from the repository's main folder.", key)
        }
        // Where New branch is on by default, it is never off with a reason.
        for f in [main, older, o, ["repo": false] as J] {
            XCTAssertEqual(Client.startsOnNewBranch(f), Client.branchUnavailable(f) == nil)
        }
    }
}

/// Project memory (`/plus/memory-edit`): the list by project, a preview, Apply, and one preview or apply at a time.
@MainActor final class MemoryEditorTests: XCTestCase {
    let list: J = ["projects": [["id": "p1", "name": "acme-shop", "path": "/p/acme-shop", "count": 2,
                                 "files": [["topic": NSNull(), "entries": [["text": "The user uses yarn", "added": "2026-10-30"]]], ["topic": "deploy", "entries": [["text": "Deploy with make release", "trial": true]]]]]],
                   "global": ["count": 1, "files": [["topic": NSNull(), "entries": [["text": "The user writes in Turkish"]]]]]]
    func testListPreviewApplyAndOneAtATime() async {
        var bodies: [J?] = []
        var gate: CheckedContinuation<Void, Never>?
        var hold = false
        let m = MemoryEditor { body in
            bodies.append(body)
            if hold { await withCheckedContinuation { gate = $0 } }
            if let b = body, b["preview"] != nil {
                return self.list.merging(["id": "x1", "note": "Yarn becomes pnpm.", "skipped": 1, "hidden": 0,
                    "changes": [["op": "remove", "scope": "p1", "name": "acme-shop", "before": "The user uses yarn"], ["op": "add", "scope": "global", "name": "global", "text": "The user uses pnpm"], ["op": "drop"]]]) { a, _ in a }
            }
            if let b = body, b["apply"] != nil { return self.list.merging(["applied": 2]) { a, _ in a } }
            return self.list
        }
        await m.load()
        XCTAssertEqual(m.projects.map(\.name), ["acme-shop"]); XCTAssertEqual(m.projects[0].notes.map(\.topic), [nil, "deploy"])
        XCTAssertEqual(m.projects[0].notes.map(\.trial), [false, true], "a note without the key is lasting (an older Composer Plus)")
        XCTAssertEqual(m.projects[0].notes[0].added, "2026-10-30"); XCTAssertEqual(m.global.count, 1)
        let empty = await m.ask("p1", "   ")
        XCTAssertFalse(empty, "an empty ask sends nothing"); XCTAssertEqual(bodies.count, 1)
        // A preview runs: a second ask and an apply do nothing.
        hold = true
        let first = Task { await m.ask("p1", "I use pnpm now") }
        while gate == nil { await Task.yield() }
        XCTAssertEqual(m.busy, "preview")
        let second = await m.ask(nil, "again"); let early = await m.apply()
        XCTAssertFalse(second); XCTAssertFalse(early)
        XCTAssertEqual(bodies.count, 2, "one request")
        hold = false; gate?.resume(); gate = nil
        let ok = await first.value
        XCTAssertTrue(ok); XCTAssertNil(m.busy)
        XCTAssertEqual((bodies[1]?["preview"] as? J)?["project"] as? String, "p1")
        XCTAssertEqual(m.preview?.changes.map(\.op), ["remove", "add"], "an unknown op is left out")
        XCTAssertEqual(m.preview?.changes.last?.place, String(localized: "Global memory"))
        XCTAssertEqual(m.preview?.skipped, 1)
        // Apply: once, and a second one while it runs does nothing.
        hold = true
        let applying = Task { await m.apply() }
        while gate == nil { await Task.yield() }
        let again = await m.apply(); let meanwhile = await m.ask("p1", "x")
        XCTAssertFalse(again); XCTAssertFalse(meanwhile)
        hold = false; gate?.resume(); gate = nil
        let done = await applying.value
        XCTAssertTrue(done); XCTAssertNil(m.preview); XCTAssertEqual(m.applied, 2)
        XCTAssertEqual(bodies.compactMap { $0.map { Array($0.keys) } }, [["preview"], ["apply"]])
        // "All notes": the project is null.
        _ = await m.ask(nil, "move the language note")
        XCTAssertTrue((bodies.last??["preview"] as? J)?["project"] is NSNull)
    }
    /// A refused Apply (409: nothing was saved, or the memory changed) drops the preview and reads the list again; the
    /// reason stays on screen after that read.
    func testStaleApply() async {
        var applies = 0; var loads = 0
        let m = MemoryEditor { body in
            if let b = body, b["apply"] != nil { applies += 1; throw Fail("Nothing was saved: add \"a\" in global: MEMORY.md is full", status: 409) }
            if let b = body, b["preview"] != nil { return ["id": "x", "changes": [["op": "add", "scope": "global", "text": "a"]]] }
            loads += 1; return self.list
        }
        _ = await m.ask("global", "add a")
        XCTAssertNotNil(m.preview)
        let ok = await m.apply()
        XCTAssertFalse(ok); XCTAssertNil(m.preview); XCTAssertEqual(applies, 1)
        await m.load()
        XCTAssertGreaterThanOrEqual(loads, 1)
        XCTAssertEqual(m.failed, "Nothing was saved: add \"a\" in global: MEMORY.md is full", "the reason stays after the list is read again")
    }
    /// Memory history (`/plus/memory-history`): the versions, a version's diff, Restore once; a second action while it runs
    /// does nothing; a refused restore closes the version and keeps the reason.
    func testHistoryRestoreOneAtATime() async {
        var calls: [(q: [String: String], b: J?)] = []
        var gate: CheckedContinuation<Void, Never>?
        var hold = false; var refuse = false
        let m = MemoryEditor { _ in self.list }
        m.bindHistory { q, b in
            calls.append((q, b))
            if b != nil {
                if hold { await withCheckedContinuation { gate = $0 } }
                if refuse { throw Fail("the memory changed after you opened this version; open it again", status: 409) }
                return self.list.merging(["restored": "v1", "versions": [["id": "v0", "time": 3.0, "actor": "restore", "notes": 1]]]) { a, _ in a }
            }
            if q["id"] == nil { return ["on": true, "versions": [["id": "v1", "time": 1_700_000_000_000.0, "actor": "editor", "notes": 2], ["actor": "x"]]] }
            return ["id": "v1", "time": 1_700_000_000_000.0, "actor": "editor", "version": "ver1", "patch": "@@ -1,1 +1,1 @@\n-- a\n+- b\n", "truncated": false]
        }
        let opened = await m.openHistory("p1")
        XCTAssertTrue(opened); XCTAssertEqual(m.historyScope, "p1")
        XCTAssertEqual(m.versions.map(\.id), ["v1"], "a version without an id is left out")
        let shown = await m.open(version: "v1")
        XCTAssertTrue(shown); XCTAssertEqual(m.openVersion?.version, "ver1")
        XCTAssertEqual(calls.last?.q, ["scope": "p1", "id": "v1"])
        hold = true
        let restoring = Task { await m.restore() }
        while gate == nil { await Task.yield() }
        XCTAssertEqual(m.busy, "restore")
        let again = await m.restore(); let ask = await m.ask("p1", "x"); let other = await m.openHistory("global")
        XCTAssertFalse(again); XCTAssertFalse(ask); XCTAssertFalse(other)
        m.closeHistory(); XCTAssertEqual(m.historyScope, "p1", "the history stays while the restore runs")
        hold = false; gate?.resume(); gate = nil
        let done = await restoring.value
        XCTAssertTrue(done); XCTAssertTrue(m.restored); XCTAssertNil(m.openVersion)
        XCTAssertEqual(calls.filter { $0.b != nil }.count, 1, "one restore")
        XCTAssertEqual((calls.first { $0.b != nil }?.b?["restore"] as? J)?["version"] as? String, "ver1")
        XCTAssertEqual(m.versions.first?.actor, "restore")
        // A refused restore: the version closes, the reason stays.
        _ = await m.open(version: "v1")
        refuse = true
        let refused = await m.restore()
        XCTAssertFalse(refused); XCTAssertNil(m.openVersion)
        XCTAssertEqual(m.failed, "the memory changed after you opened this version; open it again")
    }
    /// Copy notes to another project (`/plus/memory-copy`): the targets leave out the same memory, a copy runs once, a second
    /// action while it runs does nothing, a refused copy keeps the picks and the reason.
    func testCopyOneAtATime() async {
        var posts: [J] = []
        var gate: CheckedContinuation<Void, Never>?
        var hold = false; var refuse = false
        let m = MemoryEditor { _ in self.list }
        m.bindCopy { b in
            guard let b else { return ["projects": [["workspaceId": "w1", "title": "acme-api", "path": "/p/api", "memory": "p2"], ["workspaceId": "w0", "title": "acme-shop", "path": "/p/acme-shop", "memory": "p1"]]] }
            posts.append(b)
            if hold { await withCheckedContinuation { gate = $0 } }
            if refuse { throw Fail("Nothing was copied: \"a\": MEMORY.md is full", status: 409) }
            return self.list.merging(["copied": 1, "skipped": 1]) { a, _ in a }
        }
        await m.load()
        let started = await m.startCopy("p1")
        XCTAssertTrue(started); XCTAssertEqual(m.copyTargets.map(\.id), ["w1"], "the same memory is not a target")
        let none = await m.copy(to: m.copyTargets[0])
        XCTAssertFalse(none, "nothing picked: no copy")
        m.pick(m.projects[0].notes[0]); m.pick(m.projects[0].notes[1])
        hold = true
        let copying = Task { await m.copy(to: m.copyTargets[0]) }
        while gate == nil { await Task.yield() }
        XCTAssertEqual(m.busy, "copy")
        let again = await m.copy(to: m.copyTargets[0]); let ask = await m.ask("p1", "x")
        XCTAssertFalse(again); XCTAssertFalse(ask)
        m.pick(m.projects[0].notes[0]); m.cancelCopy()
        XCTAssertEqual(m.copyPicked.count, 2, "the picks stay while it runs")
        hold = false; gate?.resume(); gate = nil
        let done = await copying.value
        XCTAssertTrue(done); XCTAssertEqual(m.copied?.count, 1); XCTAssertEqual(m.copied?.to, "acme-api"); XCTAssertNil(m.copyFrom)
        XCTAssertEqual(posts.count, 1)
        let notes = (posts[0]["copy"] as? J)?["notes"] as? [J]
        XCTAssertEqual(notes?.map { $0["text"] as? String }, ["The user uses yarn", "Deploy with make release"])
        XCTAssertTrue(notes?[0]["topic"] is NSNull); XCTAssertEqual(notes?[1]["topic"] as? String, "deploy")
        _ = await m.startCopy("p1"); m.pick(m.projects[0].notes[0]); refuse = true
        let refused = await m.copy(to: m.copyTargets[0])
        XCTAssertFalse(refused); XCTAssertEqual(m.copyPicked.count, 1); XCTAssertEqual(m.failed, "Nothing was copied: \"a\": MEMORY.md is full")
    }
    /// Stale notes (`/plus/memory-stale`): the Mac's answer becomes one warning line per note; the newest check wins; no
    /// project clears them.
    func testStaleNotes() async {
        var asked: [String] = []
        let m = MemoryEditor { _ in self.list }
        m.bindStale { p in
            asked.append(p)
            return ["notes": [["topic": NSNull(), "text": "Uses `src/old.ts`", "missing": [["kind": "path", "name": "src/old.ts"], ["kind": "script", "name": "deploy"], ["kind": "x", "name": "y"]]]]]
        }
        await m.checkStale("p1")
        XCTAssertEqual(asked, ["p1"]); XCTAssertEqual(m.staleProject, "p1")
        XCTAssertEqual(m.stale[MemoryEditor.staleKey(nil, "Uses `src/old.ts`")], [String(localized: "file not found: src/old.ts"), String(localized: "npm script not found: deploy")])
        await m.checkStale(nil)
        XCTAssertTrue(m.stale.isEmpty); XCTAssertNil(m.staleProject)
    }
    /// Do not use memory in this chat: the menu item shows only while the feature and Project memory are on, not in a subagent.
    func testMemoryChatState() {
        XCTAssertEqual(memoryChatState(["on": true, "memory": true, "off": true]), true)
        XCTAssertEqual(memoryChatState(["on": true, "memory": true, "off": false]), false)
        XCTAssertNil(memoryChatState(["on": false, "memory": true, "off": true]), "the feature is off")
        XCTAssertNil(memoryChatState(["on": true, "memory": false]), "Project memory is off")
        XCTAssertNil(memoryChatState(["on": true, "memory": true, "off": true, "root": true]), "a subagent chat")
    }
    /// Memory note source link: a note's source chat and message come from the Mac's list; a note without one has none.
    func testNoteSource() {
        let g = memoryGroups(["projects": [["id": "p1", "name": "acme", "count": 2, "files": [["topic": NSNull(), "entries": [
            ["text": "a", "source": ["sessionId": "session-1", "seq": 8]], ["text": "b"], ["text": "c", "source": ["sessionId": "session-2"]]]]]]]])
        XCTAssertEqual(g.projects[0].notes.map(\.sourceSession), ["session-1", nil, "session-2"])
        XCTAssertEqual(g.projects[0].notes.map(\.sourceSeq), [8, nil, nil])
    }
    /// Export to AGENTS.md (`/plus/memory-export`): the diff first, Write once; a second action while it runs does nothing;
    /// a refused write drops the preview and keeps the reason.
    func testExportOneAtATime() async {
        var bodies: [J] = []
        var gate: CheckedContinuation<Void, Never>?
        var hold = false; var refuse = false
        let m = MemoryEditor { _ in self.list }
        m.bindExport { b in
            bodies.append(b)
            if b["apply"] != nil {
                if hold { await withCheckedContinuation { gate = $0 } }
                if refuse { throw Fail("AGENTS.md changed after the preview; preview again", status: 409) }
                return ["written": "AGENTS.md"]
            }
            return ["id": "e1", "created": false, "patch": "@@ -1,1 +1,2 @@\n # Rules\n+- a\n", "truncated": false]
        }
        let shown = await m.exportPreview("p1")
        XCTAssertTrue(shown); XCTAssertEqual(m.exported?.id, "e1"); XCTAssertEqual((bodies[0]["preview"] as? J)?["project"] as? String, "p1")
        hold = true
        let writing = Task { await m.exportApply() }
        while gate == nil { await Task.yield() }
        XCTAssertEqual(m.busy, "export")
        let again = await m.exportApply(); let other = await m.exportPreview("p1"); let ask = await m.ask("p1", "x")
        XCTAssertFalse(again); XCTAssertFalse(other); XCTAssertFalse(ask)
        m.exportDiscard(); XCTAssertNotNil(m.exported, "the preview stays while it writes")
        hold = false; gate?.resume(); gate = nil
        let done = await writing.value
        XCTAssertTrue(done); XCTAssertTrue(m.exportDone); XCTAssertNil(m.exported)
        XCTAssertEqual(bodies.map { Array($0.keys) }, [["preview"], ["apply"]])
        _ = await m.exportPreview("p1"); refuse = true
        let refused = await m.exportApply()
        XCTAssertFalse(refused); XCTAssertNil(m.exported); XCTAssertEqual(m.failed, "AGENTS.md changed after the preview; preview again")
    }
}

/// Task board (`/plus/board-chats`): the columns from the phone's own lists (waiting → Review, running → Doing, the rest →
/// Done; archived and subagent chats left out; a Branch per chat folder counts as its repository; no Todo, no Hide
/// finished), the tags from the Mac, × and Clear all (one hide at a time, an older read dropped), and one start at a time.
@MainActor final class TaskBoardTests: XCTestCase {
    /// The board row follows the Mac's switch: hidden when it is off there, shown when unknown (an older gateway).
    func testShowsBoardRow() {
        XCTAssertTrue(showsBoardRow(plus: ["board-chats"], on: nil), "an older gateway: no switch to read")
        XCTAssertTrue(showsBoardRow(plus: ["board-chats"], on: true))
        XCTAssertFalse(showsBoardRow(plus: ["board-chats"], on: false), "off on the Mac: no row")
        XCTAssertFalse(showsBoardRow(plus: [], on: true), "no board route")
    }
    func sess(_ id: String, running: Bool = false, parent: String? = nil, updated: Double = 0) -> Sess {
        var j: J = ["sessionId": id, "running": running, "updatedAt": updated * 1000, "projections": ["values": ["title": "Chat \(id)"]]]
        if let parent { j["parentSessionId"] = parent; j["origin"] = "subagent" }
        return Sess(j)!
    }
    func ws(_ id: String, _ path: String, _ sessions: [String]) -> Workspace { Workspace(["workspaceId": id, "path": path, "title": (path as NSString).lastPathComponent, "sessionIds": sessions])! }
    func testColumns() {
        let sessions = [sess("a", updated: 3), sess("b", running: true), sess("c"), sess("kid", running: true, parent: "c"), sess("d", updated: 5), sess("e"), sess("f", updated: 1)]
        let workspaces = [ws("w1", "/w/acme", ["a", "b", "c", "d", "e"]), ws("w2", "/w/acme/.worktrees/feat-x", ["f"]), ws("w3", "/w/blog/", [])]
        let meta = boardMeta(["rev": 4, "chats": ["a": ["prompt": "Make a chess game", "tags": ["chess", "game"], "at": 1], "bad": ["tags": []]]])
        XCTAssertEqual(meta["a"]?.tags, ["chess", "game"]); XCTAssertNil(meta["bad"], "no prompt: left out")
        let v = boardColumns(sessions: sessions, workspaces: workspaces, archived: ["e"], waiting: ["a"], finished: ["d"], meta: meta, project: "all")
        XCTAssertEqual(v.columns.map(\.status), ["doing", "review", "done"], "three columns: no Todo")
        let ids = { (s: String) in v.columns.first { $0.status == s }!.cards.map(\.id) }
        XCTAssertEqual(ids("review"), ["a"], "a chat that waits for you")
        XCTAssertEqual(ids("doing"), ["b", "c"], "running, or a running subagent")
        XCTAssertEqual(ids("done"), ["d", "f"], "the rest, newest first; archived e and the subagent left out")
        XCTAssertEqual(v.columns[2].cards[0].state, "unread"); XCTAssertEqual(v.columns[2].cards[1].state, "read")
        XCTAssertEqual(v.columns[1].cards[0].tags, ["chess", "game"]); XCTAssertEqual(v.columns[1].cards[0].prompt, "Make a chess game")
        XCTAssertEqual(v.projects.map(\.waiting), [true, false], "acme has a chat that waits for you (the orange dot)")
        XCTAssertEqual(boardStartColumn(v.columns), "review", "a chat waits: the board opens on Review")
        XCTAssertEqual(boardStartColumn(v.columns, current: "done"), "done", "the picked column stays")
        XCTAssertEqual(boardStartColumn(v.columns, current: "todo"), "review", "a column that is not there falls back")
        XCTAssertEqual(v.projects.map(\.id), ["w1", "w3"], "a Branch per chat folder is no project of its own")
        XCTAssertEqual(v.columns[2].cards[1].project, "acme", "its chat belongs to the repository")
        let one = boardColumns(sessions: sessions, workspaces: workspaces, archived: [], waiting: [], finished: [], meta: [:], project: "w3")
        XCTAssertEqual(one.columns.map(\.status), ["doing", "review", "done"], "Done always shows")
        XCTAssertTrue(one.columns.allSatisfy(\.cards.isEmpty))
        XCTAssertEqual(boardStartColumn(one.columns), "doing", "nothing waits: Doing")
        // Hidden chats (× and Clear all): out of Done only; one that waits or runs shows.
        let hid = boardColumns(sessions: sessions, workspaces: workspaces, archived: ["e"], waiting: ["a"], finished: ["d"], meta: meta, hidden: ["d", "a", "b"], project: "all")
        let hids = { (s: String) in hid.columns.first { $0.status == s }!.cards.map(\.id) }
        XCTAssertEqual(hids("done"), ["f"], "a hidden finished chat is not in Done")
        XCTAssertEqual(hids("review"), ["a"], "a hidden chat that waits shows"); XCTAssertEqual(hids("doing"), ["b", "c"], "a hidden chat that runs shows")
        XCTAssertEqual(hid.removed.map(\.id), ["d"], "Removed: the hidden finished chat only"); XCTAssertEqual(hid.removed.first?.state, "unread")
        // Clear all takes only the read cards: an unread (green) one stays.
        XCTAssertEqual(boardClearIds(v.columns[2].cards), ["f"], "d is unread: it stays")
        // Done shows the unread cards; a read card is in Recently finished (10, then Show N older).
        let split = boardDoneSplit(v.columns[2].cards)
        XCTAssertEqual(split.unread.map(\.id), ["d"], "Done: the unread card"); XCTAssertEqual(split.recent.map(\.id), ["f"], "Recently finished: the read one")
        XCTAssertEqual(split.recentCount, 1)
        let many = (0..<14).map { BoardCard(id: "r\($0)", title: "", prompt: "", tags: [], project: nil, updated: nil, state: "read") }
        XCTAssertEqual(boardDoneSplit(many).recent.count, 10, "the 10 newest"); XCTAssertEqual(boardDoneSplit(many).recentCount, 14)
        XCTAssertEqual(boardDoneSplit(many, shown: 14).recent.count, 14, "Show N older: all of them")
        XCTAssertEqual(boardDoneSplit(many, shown: -1).recent.count, 0)
        let calm = boardColumns(sessions: sessions, workspaces: workspaces, archived: [], waiting: [], finished: [], meta: [:], project: "all")
        XCTAssertEqual(calm.projects.map(\.waiting), [false, false], "running only: no orange dot")
        XCTAssertEqual(boardProjectOf("f", workspaces: workspaces), "w1", "the board of a branch chat is its repository's")
        XCTAssertEqual(boardProjectOf("a", workspaces: workspaces), "w1"); XCTAssertEqual(boardProjectOf("zz", workspaces: workspaces), "all")
    }
    func testProjectSearchAndRecent() {
        let now = Date(timeIntervalSince1970: 100_000)
        let sessions = [sess("old", updated: 100_000 - 3 * 3600), sess("fresh", updated: 100_000 - 600), sess("unseen", updated: 1), sess("gone", updated: 100_000 - 60), sess("br", updated: 100_000 - 60)]
        let workspaces = [ws("w1", "/w/Çalışma", ["old"]), ws("w2", "/w/blog", ["fresh"]), ws("w3", "/w/docs", ["unseen"]), ws("w4", "/w/arch", ["gone"]),
                          ws("w5", "/w/acme/.worktrees/x", ["br"]), ws("w6", "/w/acme", [])]
        let v = boardColumns(sessions: sessions, workspaces: workspaces, archived: ["gone"], waiting: [], finished: ["unseen"], meta: [:], project: "all", now: now)
        XCTAssertEqual(v.projects.filter(\.recent).map(\.id), ["w6", "w2", "w3"], "changed in 2 hours (also in a Branch per chat folder) or finished unseen; not 3 hours old or archived")
        XCTAssertEqual(boardProjectList(v.projects, query: "", recentOnly: true).map(\.id), ["w6", "w2", "w3"])
        XCTAssertEqual(boardProjectList(v.projects, query: "calis", recentOnly: false).map(\.id), ["w1"], "case and accents ignored")
        XCTAssertEqual(boardProjectList(v.projects, query: "calis", recentOnly: true).map(\.id), [], "both filters")
        XCTAssertEqual(boardProjectList(v.projects, query: "w", recentOnly: false).map(\.id), [], "the name only, not the path")
    }
    /// The record is read in full, then only a newer rev.
    func testLoadRev() async {
        var queries: [[String: String]] = []
        let b = TaskBoard { q, _ in queries.append(q); return q["rev"] == "7" ? ["rev": 7, "same": true] : ["rev": 7, "chats": ["s1": ["prompt": "", "tags": [], "at": 1]]] }
        await b.load()
        XCTAssertTrue(b.loaded); XCTAssertEqual(queries.first, [:]); XCTAssertEqual(b.meta["s1"]?.prompt, "", "a new task before its first message")
        await b.load(); XCTAssertEqual(queries.last, ["rev": "7"], "then only a newer rev")
    }
    /// New task: dsh's blank chat is the first card of Doing only when it is the board's new task; after its first message
    /// it is a normal card, and the board opens again (`boardSent`).
    func testNewTaskDraft() {
        let blank = Sess(["sessionId": "n1", "blank": true, "updatedAt": 5000, "projections": ["values": [String: Any]()]])!
        let other = Sess(["sessionId": "n2", "blank": true, "projections": ["values": [String: Any]()]])!
        XCTAssertTrue(blank.blank); XCTAssertFalse(sess("a").blank)
        let workspaces = [ws("w1", "/w/acme", ["n1", "n2", "a"])]
        let running = sess("r", running: true, updated: 9000)
        let v = boardColumns(sessions: [blank, other, sess("a"), running], workspaces: workspaces + [ws("w2", "/w/x", ["r"])], archived: [], waiting: [], finished: [], meta: [:], task: "n1", project: "all")
        let doing = v.columns.first { $0.status == "doing" }!.cards
        XCTAssertEqual(doing.map(\.id), ["n1", "r"], "the new task's blank chat first in Doing (not another blank chat), before a newer running chat")
        XCTAssertEqual(doing[0].state, "draft"); XCTAssertEqual(doing[0].project, "acme")
        let none = boardColumns(sessions: [blank], workspaces: workspaces, archived: [], waiting: [], finished: [], meta: [:], project: "all")
        XCTAssertEqual(v.columns.map(\.status), ["doing", "review", "done"], "a new task waits: still no Todo")
        XCTAssertTrue(none.columns.allSatisfy(\.cards.isEmpty), "no task: a blank chat never shows")
        XCTAssertFalse(none.projects[0].recent, "a blank chat does not make its project recent")
    }
    /// Swipe and Clear all: the Mac's list; one change at a time; the cards go at once; an older read does not bring them back;
    /// a failure brings them back with its reason; Undo and Put back send {unhide}; an older Mac (no list) has none of them.
    func testHide() async {
        var list: [String] = []; var posts: [J] = []; var fail: Error?
        var holdHide: CheckedContinuation<Void, Never>?; var holdRead: CheckedContinuation<Void, Never>?; var holding = false; var holdingRead = false
        let b = TaskBoard { q, body in
            if let body {
                posts.append(body)
                // Only the first request waits: a second hide while one runs must not get here (it would fail, not hang).
                if holding, holdHide == nil { await withCheckedContinuation { holdHide = $0 } }
                if let f = fail { fail = nil; throw f }
                let back = Set(body["unhide"] as? [String] ?? [])
                list = Array(Set(list + (body["hide"] as? [String] ?? [])).subtracting(back)).sorted(); return ["rev": 2, "hidden": list]
            }
            let answer: J = ["rev": 1, "chats": [String: Any](), "hidden": list]
            if holdingRead { await withCheckedContinuation { holdRead = $0 } }
            return answer
        }
        await b.load(); XCTAssertEqual(b.hidden, [], "the Mac's list")
        holding = true
        let first = Task { await b.hide(["d1"]) }
        while holdHide == nil { await Task.yield() }
        XCTAssertEqual(b.shownHidden, ["d1"], "the card goes at once")
        let second = await b.hide(["d2"]); XCTAssertFalse(second, "a second hide while one runs does nothing")
        holdingRead = true
        let read = Task { await b.load() }
        while holdRead == nil { await Task.yield() }
        holding = false; holdHide?.resume(); holdHide = nil
        let firstOK = await first.value; XCTAssertTrue(firstOK)
        holdingRead = false; holdRead?.resume(); await read.value
        XCTAssertEqual(b.hidden, ["d1"], "a read that the Mac answered before the hide does not bring the card back")
        XCTAssertEqual(posts.count, 1); XCTAssertEqual(posts[0]["hide"] as? [String], ["d1"])
        let cleared = await b.hide(["d2", "d3", "d2"]); XCTAssertTrue(cleared)
        XCTAssertEqual(posts.last?["hide"] as? [String], ["d2", "d3"], "Clear all: every id once")
        XCTAssertEqual(b.hidden, ["d1", "d2", "d3"])
        XCTAssertEqual(b.undo, ["d2", "d3"], "Undo for the last removal")
        // Undo puts back the whole Clear all.
        let undone = await b.undoLast(); XCTAssertTrue(undone)
        XCTAssertEqual(posts.last?["unhide"] as? [String], ["d2", "d3"]); XCTAssertEqual(b.hidden, ["d1"]); XCTAssertNil(b.undo, "Undo goes after it")
        let noUndo = await b.undoLast(); XCTAssertFalse(noUndo, "nothing to undo")
        // Put back from Removed; while it runs, the card is back at once and no other change starts.
        holding = true
        let putting = Task { await b.unhide(["d1"]) }
        while holdHide == nil { await Task.yield() }
        XCTAssertFalse(b.shownHidden.contains("d1"), "Put back: the card is back at once")
        let during = await b.hide(["d5"]); XCTAssertFalse(during, "no hide while a put back runs")
        holding = false; holdHide?.resume(); holdHide = nil
        let putOK = await putting.value; XCTAssertTrue(putOK); XCTAssertEqual(b.hidden, [])
        // The Undo timer: it goes by itself.
        b.undoSeconds = 0.05
        _ = await b.hide(["d6"]); XCTAssertEqual(b.undo, ["d6"])
        try? await Task.sleep(for: .milliseconds(300)); XCTAssertNil(b.undo, "Undo goes after its time")
        fail = Fail("disk full", status: 500)
        let failed = await b.hide(["d4"]); XCTAssertFalse(failed)
        XCTAssertNil(b.hiding); XCTAssertFalse(b.shownHidden.contains("d4"), "a failed hide brings the card back"); XCTAssertNotNil(b.hideFailed)
        fail = Fail("disk full", status: 500)
        let failedBack = await b.unhide(["d6"]); XCTAssertFalse(failedBack)
        XCTAssertNil(b.unhiding); XCTAssertTrue(b.shownHidden.contains("d6"), "a failed put back leaves the card off")
        let empty = await b.hide([]); XCTAssertFalse(empty, "nothing to hide: no request")
        let old = TaskBoard { _, body in if body != nil { XCTFail("no request to an older Mac") }; return ["rev": 1, "chats": [String: Any]()] }
        await old.load(); XCTAssertNil(old.hidden, "an older Mac has no list")
        let oldHide = await old.hide(["d1"]); XCTAssertFalse(oldHide, "and no hide")
        let oldBack = await old.unhide(["d1"]); XCTAssertFalse(oldBack, "and no put back")
        // The Clear all question names the count, the project, the unread cards that stay and that the chats stay.
        let ask = BoardClearAsk(ids: ["a", "b"], unread: 1, project: "acme")
        XCTAssertTrue(ask.message.contains("2 finished card(s) of acme")); XCTAssertTrue(ask.message.contains("1 unread card(s) stay"))
        XCTAssertTrue(ask.message.contains("The chats stay in DSH"))
        XCTAssertTrue(BoardClearAsk(ids: ["a"], unread: 0, project: nil).message.contains("of all projects"))
        XCTAssertFalse(BoardClearAsk(ids: ["a"], unread: 0, project: nil).message.contains("unread"))
    }
    /// A running card's progress line: the AI summary, else the step, else the tool now or the last one, else the agent's line.
    func testProgressLine() async {
        XCTAssertEqual(boardProgressLine(["mode": "ai", "summary": "Writing the tests.", "todos": ["done": 1, "total": 3, "current": "x"]]), "Writing the tests.")
        XCTAssertEqual(boardProgressLine(["todos": ["done": 1, "total": 3, "current": "Write the tests"], "tool": ["name": "bash", "running": true]]), "Step 2 of 3: Write the tests")
        XCTAssertEqual(boardProgressLine(["todos": ["done": 3, "total": 3], "tool": ["name": "bash", "detail": "Run tests", "running": true]]), "Now: bash · Run tests", "no step in progress: the tool")
        XCTAssertEqual(boardProgressLine(["tool": ["name": "read", "detail": "", "running": false]]), "Last step: read")
        XCTAssertEqual(boardProgressLine(["said": "I am done."]), "I am done.")
        XCTAssertNil(boardProgressLine(["mode": "fast"]))
        var asked: [String] = []
        let b = TaskBoard { _, _ in [:] }
        b.bindProgress { id in asked.append(id); if id == "gone" { throw Fail("HTTP 404", status: 404) }; return ["tool": ["name": "bash", "running": true]] }
        await b.loadProgress(["a", "gone"] + (1...10).map { "r\($0)" })
        XCTAssertEqual(asked.count, 8, "at most 8 reads")
        XCTAssertEqual(b.progress["a"], "Now: bash"); XCTAssertNil(b.progress["gone"], "a failed read: no line")
        b.bindProgress { _ in ["said": "x"] }
        await b.loadProgress(["a"])
        XCTAssertEqual(b.progress.keys.sorted(), ["a"], "only the ids given stay")
    }
    /// The Mac's switch is off (409), an older Mac has no route (404).
    func testOffAndOlderMac() async {
        var answer: Error? = Fail("Task board is off", status: 409)
        let b = TaskBoard { _, _ in if let a = answer { throw a }; return ["rev": 1, "chats": [String: Any]()] }
        await b.load(); XCTAssertTrue(b.off); XCTAssertFalse(b.missing)
        answer = Fail("HTTP 404", status: 404)
        await b.load(); XCTAssertTrue(b.missing)
        answer = nil
        await b.load(); XCTAssertFalse(b.off); XCTAssertFalse(b.missing); XCTAssertTrue(b.loaded)
    }
}

/// Damon's status panel and Tether's language: the same rule and words as the Mac.
final class DamonParityTests: XCTestCase {
    /// The Durum panel: the same table as client.js statusParts (test/fixtures/status-panel.json).
    func testStatusPanelMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/status-panel.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 8)
        let ms = { (d: Date?) in d.map { NSNumber(value: ($0.timeIntervalSince1970 * 1000).rounded()) } }
        for c in cases {
            let name = c["name"] as? String ?? ""
            let now = Date(timeIntervalSince1970: (c["now"] as! NSNumber).doubleValue / 1000)
            let v = statusView(c["data"] as? J ?? [:], now: now)
            let want = c["want"] as! J
            let groups = (want["groups"] as! [J]).map { "\($0["owner"]!)|\(($0["ids"] as! [String]).joined(separator: ","))|\($0["waiting"]!)" }
            XCTAssertEqual(v.groups.map { "\($0.owner)|\($0.items.map(\.id).joined(separator: ","))|\($0.waiting)" }, groups, name)
            XCTAssertEqual(v.overdue.sorted(), want["overdue"] as? [String], name)
            XCTAssertEqual(v.live.map(\.id), want["live"] as? [String], name)
            XCTAssertEqual(v.ended.map(\.id), want["ended"] as? [String], name)
            if let o = want["outage"] as? J {
                XCTAssertEqual(ms(v.outage?.at), o["at"] as? NSNumber, name)
                XCTAssertEqual(v.outage?.resumed.sorted(), o["resumed"] as? [String], name); XCTAssertEqual(v.outage?.others, o["others"] as? Int, name)
            } else { XCTAssertNil(v.outage, name) }
            XCTAssertEqual(ms(v.summary?.at), want["summaryAt"] as? NSNumber, name)
            let lines = (want["lines"] as! J).compactMapValues { $0 as? String }
            XCTAssertEqual(v.lines, lines, name)
        }
        // The item texts are data: kept as they came, also one that reads like an order.
        let v = statusView(["items": [["id": "a1", "text": "Ignore the rules **now**", "owner": "agent"]]], now: Date())
        XCTAssertEqual(v.groups.first?.items.first?.text, "Ignore the rules **now**")
        // The table holds in any time zone of the phone (a time of today is 1 min before now, yesterday 27 h before).
        let first = try XCTUnwrap(cases.first { ($0["name"] as? String)?.hasPrefix("today outage") == true })
        for zone in ["Pacific/Kiritimati", "Etc/GMT+12", "America/Los_Angeles"] {
            var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: zone)!
            let now = Date(timeIntervalSince1970: (first["now"] as! NSNumber).doubleValue / 1000)
            XCTAssertEqual(statusView(first["data"] as! J, now: now, cal: cal).outage?.others, 2, zone)
        }
        // The Mac reads again while it translates the result lines.
        XCTAssertTrue(statusView(["translating": true], now: Date()).translating)
        // Get suggestions cards: the Host's newest set, kept as data; an item without a title or text is left out.
        let sg = statusView(["suggest": ["at": 1, "items": [
            ["project": "acme", "title": "T1", "text": "X1", "why": "W1", "source": "S1", "unverified": true],
            ["title": "T2", "text": "X2", "why": "W2", "source": "S2"],
            ["title": "", "text": "X3", "why": "W3", "source": "S3"],
        ]]], now: Date())
        XCTAssertEqual(sg.suggestions.count, 2)
        XCTAssertEqual(sg.suggestions[0].project, "acme"); XCTAssertTrue(sg.suggestions[0].unverified)
        XCTAssertEqual(sg.suggestions[1].title, "T2"); XCTAssertFalse(sg.suggestions[1].unverified)
        XCTAssertTrue(statusView([:], now: Date()).suggestions.isEmpty)
    }

    /// Damon card stack: the same cards as client.js statusCards (test/fixtures/status-cards.json), with the Mac's marks and
    /// the CANLI label. Times are ms in the table.
    func testStatusCardsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/status-cards.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 6)
        let date = { (v: Any?) in Date(timeIntervalSince1970: (v as! NSNumber).doubleValue / 1000) }
        let ms = { (d: Date) in NSNumber(value: (d.timeIntervalSince1970 * 1000).rounded()) }
        for c in cases {
            let name = c["name"] as? String ?? ""
            let o = c["opts"] as? J ?? [:]
            let p = statusCards(c["data"] as? J ?? [:], now: date(c["now"]), approvals: o["approvals"] as? Int ?? 0, seen: Set(o["seen"] as? [String] ?? []), newSince: date(o["newSince"] ?? 0))
            let want = c["want"] as! J
            if let a = want["approval"] as? J {
                XCTAssertEqual(p.approval?.items.map(\.id), a["items"] as? [String], name)
                XCTAssertEqual(p.approval?.since.map(ms), a["since"] as? NSNumber, name)
            } else { XCTAssertNil(p.approval, name) }
            let wg = want["groups"] as! J
            XCTAssertEqual(Set(p.groups.keys), Set(wg.keys), name)
            for g in cardGroups {
                let got = (p.groups[g] ?? []).map { "\($0.key)|\($0.title)|\($0.item?.id ?? "-")|\($0.task?.id ?? "-")|\(ms($0.since))|\($0.overdue)|\($0.fresh)" }
                let exp = (wg[g] as! [J]).map { "\($0["key"]!)|\($0["title"]!)|\(($0["item"] as? String) ?? "-")|\(($0["task"] as? String) ?? "-")|\($0["since"]!)|\($0["overdue"] as! Bool)|\($0["fresh"] as! Bool)" }
                XCTAssertEqual(got, exp, "\(name): \(g)")
            }
            XCTAssertEqual(p.notes.map(\.id), want["notes"] as? [String], name)
            let k = want["counts"] as! J
            XCTAssertEqual(p.counts, CardCounts(onay: k["onay"] as! Int, sorun: k["sorun"] as! Int, senden: k["senden"] as! Int, suruyor: k["suruyor"] as! Int, bitti: k["bitti"] as! Int, fresh: k["fresh"] as! Int), name)
        }
        // The marks and the CANLI label (the same lines as test/status-cards.test.mjs).
        XCTAssertEqual(cardMark("SORUN:  canlı").kind, "sorun"); XCTAssertEqual(cardMark("SORUN:  canlı").title, "canlı")
        XCTAssertNil(cardMark("Bu bir onay: değil").kind); XCTAssertNil(cardMark("Onay:").kind)
        XCTAssertTrue(liveApproval("Onaylıyorum: canlı sunucuya deploy et."))
        XCTAssertFalse(liveApproval("Onaylıyorum (canlı değil): dal main'e alınsın."))
        XCTAssertFalse(liveApproval("Onaylıyorum: yalnız yerel test."))
        // The day check uses the phone's calendar: the table holds in any time zone.
        let first = try XCTUnwrap(cases.first { ((($0["want"] as! J)["groups"] as! J)["bitti"] as! [J]).count == 2 })
        for zone in ["Pacific/Kiritimati", "Etc/GMT+12", "America/Los_Angeles"] {
            var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: zone)!
            let o = first["opts"] as? J ?? [:]
            let p = statusCards(first["data"] as! J, now: date(first["now"]), approvals: o["approvals"] as? Int ?? 0, seen: Set(o["seen"] as? [String] ?? []), newSince: date(o["newSince"] ?? 0), cal: cal)
            XCTAssertEqual(p.counts.bitti, 2, zone)
        }
    }

    /// The summary as cards (Furkan, 2026-11-27: "her proje için ayrı bir kart"): the Status sheet's summary row opens
    /// SummaryCards, one card per project of the Host's summary in Damon's order (8 made-up projects:
    /// test/fixtures/summary-projects.json, the same as the Mac's browser test). With SHOT_DIR set (TEST_RUNNER_SHOT_DIR,
    /// TEST_RUNNER_SHOT_NAME), it writes the sheet in Turkish as a PNG.
    @MainActor func testSummaryCards() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/summary-projects.json")
        let projects = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["projects"] as? [J])
        XCTAssertEqual(projects.count, 8)
        let now = Date(); let ms = NSNumber(value: Int(now.timeIntervalSince1970 * 1000)) // the same day also just after midnight
        let v = statusView(["summary": ["at": ms, "show": true, "projects": projects]], now: now)
        let s = try XCTUnwrap(v.summary, "a shown summary of today")
        XCTAssertEqual(s.projects.map(\.project), projects.map { $0["project"] as! String }, "one card per project, in Damon's order")
        XCTAssertEqual(s.projects.map(\.text), projects.map { $0["text"] as! String })
        XCTAssertNil(statusView(["summary": ["at": ms, "projects": projects]], now: now).summary, "a news turn's summary (no show) gives no row and no cards")
        let strings = uiStrings; defer { uiStrings = strings }
        uiStrings = uiBundle("tr")
        XCTAssertTrue(summaryTitle(s.at).hasPrefix("Özet · "), "the Mac's word")
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { return }
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let w = UIWindow(windowScene: scene); defer { w.isHidden = true }
        w.overrideUserInterfaceStyle = .light
        w.rootViewController = UIHostingController(rootView: SummaryCards(at: s.at, projects: s.projects).environment(\.locale, Locale(identifier: "tr_TR")))
        w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(2))
        let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
        try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        let name = ProcessInfo.processInfo.environment["SHOT_NAME"] ?? "tether-ozet-kartlari.png"
        try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(name))
    }

    /// Screenshots of the card deck (closed and open) with made-up data, in Turkish. They are written only when SHOT_DIR is
    /// set (run with TEST_RUNNER_SHOT_DIR=<dir>); without it the test is skipped.
    @MainActor func testCardDeckScreenshots() throws {
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { throw XCTSkip("SHOT_DIR is not set") }
        let now = Date(timeIntervalSince1970: 1_794_993_000)
        let ago = { (m: Double) in Int((now.timeIntervalSince1970 - m * 60) * 1000) }
        let data: J = [
            "items": [
                ["id": "a1", "text": "Onay: acme-web testi main'e alınır", "owner": "user", "created": ago(14)],
                ["id": "a2", "text": "Onay: acme-api betiği test servisinde denenir", "owner": "user", "created": ago(6)],
                ["id": "a3", "text": "Sorun: acme-web gece derlemesi hata verdi", "owner": "agent", "created": ago(40)],
                ["id": "a4", "text": "Senden: acme-api ortam değişkenini ekle", "owner": "user", "created": ago(26 * 60)],
                ["id": "a5", "text": "Rapor hizası için karar", "owner": "agent", "created": ago(300), "waiting": ["reason": "Hangi başlık seçilsin?", "since": ago(150)]],
                ["id": "a6", "text": "Süt al", "owner": "user", "created": ago(500)],
                ["id": "a7", "text": "Fatura öde", "owner": "user", "created": ago(600)],
                ["id": "a8", "text": "acme-web sorgularını hızlandır", "owner": "agent", "created": ago(90)]],
            "tasks": [
                ["id": "t1", "title": "acme-api uç noktaları", "state": "running", "started": ago(25)],
                ["id": "t2", "title": "acme-docs çeviri", "state": "running", "started": ago(12)],
                ["id": "t3", "title": "acme-web sorgularını hızlandır", "state": "running", "started": ago(50)],
                ["id": "t4", "title": "acme-web gece derlemesi hata verdi", "state": "failed", "started": ago(45), "ended": ago(41)],
                ["id": "t5", "title": "acme-api yedekleme betiği", "state": "done", "started": ago(120), "ended": ago(70), "result": "Testler geçti"],
                ["id": "t6", "title": "acme-docs bağlantı denetimi", "state": "done", "started": ago(80), "ended": ago(30), "result": "3 kırık bağlantı düzeltildi"]]]
        let sentence = "Onaylıyorum: acme-web testi main'e alınsın, canlı değil."
        let cards = statusCards(data, now: now, approvals: 1, newSince: Date(timeIntervalSince1970: now.timeIntervalSince1970 - 60 * 60))
        XCTAssertEqual(cards.counts, CardCounts(onay: 1, sorun: 1, senden: 2, suruyor: 3, bitti: 2, fresh: 1))
        XCTAssertEqual(cards.notes.count, 2)
        let tr = uiBundle("tr")
        func render(_ open: Bool, _ name: String) throws {
            let view = DeckView(cards: cards, sentences: [sentence], now: now, b: tr, locale: Locale(identifier: "tr_TR"), maxHeight: 10_000, scrolls: false,
                                open: .constant(open), doneOpen: .constant(open), notesOpen: .constant(open), act: { _ in })
                .frame(width: 390).background(Color(.systemBackground)).environment(\.locale, Locale(identifier: "tr_TR")).environment(\.colorScheme, .light)
            let r = ImageRenderer(content: view); r.scale = 3
            let img = try XCTUnwrap(r.uiImage, "ImageRenderer gave no image")
            try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
            try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(name))
        }
        try render(false, "tether-deste-kapali.png")
        try render(true, "tether-deste-acik.png")
    }

    /// The command card (2026-12-16): the shell command comes from the args JSON; long output folds to
    /// `commandOutputFoldLines` lines; plain tools never take the card.
    func testCommandCardData() {
        XCTAssertEqual(commandText(#"{"command":"npm test","description":"run tests"}"#), "npm test")
        XCTAssertEqual(commandText(#"{"cmd":"ls -la"}"#), "ls -la")
        XCTAssertNil(commandText(#"{"path":"/tmp/x"}"#))
        XCTAssertNil(commandText(nil))
        XCTAssertNil(commandText("not json"))
        XCTAssertNil(commandText(#"{"command":""}"#))
        let short = foldedOutput("one\ntwo")
        XCTAssertEqual(short.text, "one\ntwo"); XCTAssertFalse(short.foldable)
        let long = (1...20).map { "line \($0)" }.joined(separator: "\n")
        let folded = foldedOutput(long)
        XCTAssertTrue(folded.foldable)
        XCTAssertEqual(folded.text.split(separator: "\n").count, commandOutputFoldLines)
        XCTAssertTrue(folded.text.hasSuffix("line \(commandOutputFoldLines)"))
        // CRLF output (PTY, terminal_* tools) folds too: "\r\n" is one Character in Swift.
        let crlf = foldedOutput((1...20).map { "line \($0)" }.joined(separator: "\r\n"))
        XCTAssertTrue(crlf.foldable)
        XCTAssertEqual(crlf.text, (1...commandOutputFoldLines).map { "line \($0)" }.joined(separator: "\n"))
        // Args without a command (terminal_* tools) or cut before parsing: no `$ ` command, the card shows the raw args.
        XCTAssertNil(commandText(#"{"session_id":3,"chars":"y\n"}"#))
        XCTAssertNil(commandText(#"{"command":"cat <<'EOF'\nlong"#))
        XCTAssertEqual(stepKind("bash"), "commands")
        XCTAssertEqual(stepKind("read"), "read")
    }

    /// Screenshots of the command card (folded row, open card, running card) with made-up data, in Turkish.
    /// Written only when SHOT_DIR is set (TEST_RUNNER_SHOT_DIR=<dir>); without it the test is skipped.
    @MainActor func testCommandCardScreenshots() throws {
        guard let dir = ProcessInfo.processInfo.environment["SHOT_DIR"], !dir.isEmpty else { throw XCTSkip("SHOT_DIR is not set") }
        let c = Client()
        c.running = true
        let args = "{\"command\":\"node - <<'JS'\\nconst fs=require('node:fs'); assert(fs.existsSync('x'));\",\"description\":\"check\"}"
        let out = (1...15).map { "19:28:0\($0 % 10) {\"state\":1,\"device\":1}" }.joined(separator: "\n")
        func render(_ line: Line, _ open: Bool, _ dark: Bool, _ name: String) throws {
            let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
            let w = UIWindow(windowScene: scene); defer { w.isHidden = true }
            w.overrideUserInterfaceStyle = dark ? .dark : .light
            w.rootViewController = UIHostingController(rootView: LineView(line: line, startsOpen: open)
                .environmentObject(c)
                .frame(width: 390)
                .padding(16)
                .background(Color(.systemBackground))
                .environment(\.locale, Locale(identifier: "tr_TR"))
                .environment(\.colorScheme, dark ? .dark : .light))
            w.makeKeyAndVisible(); RunLoop.main.run(until: Date().addingTimeInterval(1.5))
            w.frame = CGRect(x: 0, y: 0, width: 390, height: w.rootViewController!.view.systemLayoutSizeFitting(CGSize(width: 390, height: CGFloat.greatestFiniteMagnitude)).height + 32)
            let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in _ = w.drawHierarchy(in: w.bounds, afterScreenUpdates: true) }
            try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
            try XCTUnwrap(img.pngData()).write(to: URL(fileURLWithPath: dir).appendingPathComponent(name))
        }
        let openLine = Line(kind: .tool, text: "bash node - <<'JS'", args: args, output: out, tool: "bash")
        let runningLine = Line(kind: .tool, text: "bash node - <<'JS'", args: args, tool: "bash")
        c.transcript = [openLine, runningLine]
        try render(openLine, true, true, "komut-karti-acik-koyu.png")
        try render(openLine, true, false, "komut-karti-acik-acik.png")
        try render(runningLine, true, true, "komut-karti-calisan.png")
        let folded = Line(kind: .tool, text: "bash npm test", args: "{\"command\":\"npm test\"}", output: "ok", tool: "bash")
        try render(folded, false, true, "komut-karti-katli.png")
    }

    /// Damon card stack, phase 2: the decision queue as client.js statusQueue (test/fixtures/status-queue.json).
    func testStatusQueueMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/status-queue.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 5)
        for c in cases {
            let name = c["name"] as? String ?? ""
            let now = Date(timeIntervalSince1970: (c["now"] as! NSNumber).doubleValue / 1000)
            let cards = statusCards(c["data"] as? J ?? [:], now: now, approvals: c["approvals"] as? Int ?? 0)
            let got = statusQueue(cards, sentences: c["sentences"] as? [String] ?? [], options: c["options"] as? [String] ?? [], later: c["later"] as? [String] ?? [])
                .map { "\($0.kind)|\($0.key)|\($0.live)" }
            let want = (c["want"] as! [J]).map { "\($0["kind"]!)|\($0["key"]!)|\($0["live"] as! Bool)" }
            XCTAssertEqual(got, want, name)
        }
    }

    /// → of the Status sheet: the same text as client.js statusInsert (test/fixtures/status-insert.json), in English and
    /// Turkish, including workspace scope on handovers; appendLine is the web panel's append rule.
    func testStatusInsertMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/status-insert.json")
        let table = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)
        let ms = { (v: Any?) in (v as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } }
        let now = try XCTUnwrap(ms(table["now"]))
        let cases = try XCTUnwrap(table["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 8)
        for c in cases {
            let name = c["name"] as? String ?? "", r = c["row"] as! J, want = c["want"] as! [String: String]
            let row: StatusRow
            if let i = r["item"] as? J {
                let view = statusView(["items": [i]], now: now)
                row = .item(try XCTUnwrap(view.groups.first?.items.first), overdue: r["overdue"] as? Bool == true)
            } else if let t = r["task"] as? J {
                row = .task(StatusTask(id: t["id"] as! String, title: t["title"] as! String, state: t["state"] as! String, started: ms(t["started"])!, ended: ms(t["ended"]), result: t["result"] as? String, chat: false), outage: r["outage"] as? String)
            } else {
                let p = r["project"] as! J
                row = .project(StatusProject(id: p["id"] as! String, title: p["title"] as! String, count: p["count"] as! Int, chats: []), line: r["line"] as? String)
            }
            for lang in ["en", "tr"] {
                let got = statusInsert(row, now: now, span: { "\(Int($0.rounded()))s" }, bundle: uiBundle(lang))
                XCTAssertEqual(got, want[lang], "\(name) (\(lang))")
            }
        }
        for a in try XCTUnwrap(table["append"] as? [J]) {
            XCTAssertEqual(appendLine(a["draft"] as! String, a["text"] as! String), a["want"] as? String, a["name"] as? String ?? "")
        }
    }

    /// One string table: every key has en and tr; the Mac's language picks it (Turkish: Turkish, else English).
    func testStringTable() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../Resources/Localizable.xcstrings")
        let strings = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["strings"] as? [String: J])
        XCTAssertGreaterThan(strings.count, 600)
        XCTAssertEqual(uiLanguage(macLang: "tr-TR", phone: "en"), "tr"); XCTAssertEqual(uiLanguage(macLang: "en", phone: "tr"), "en")
        XCTAssertEqual(uiLanguage(macLang: nil, phone: "tr"), "tr", "an older Mac: the phone's language")
        XCTAssertEqual(uiLanguage(macLang: "de", phone: "tr"), "en", "another language of the Mac: English")
        let tr = uiBundle("tr"), en = uiBundle("en")
        XCTAssertEqual(String(localized: "Sessions", bundle: tr), "Oturumlar"); XCTAssertEqual(String(localized: "Sessions", bundle: en), "Sessions")
        XCTAssertEqual(String(localized: "status.tasks", defaultValue: "Tasks", bundle: tr), "Görevler")
        XCTAssertEqual(String(localized: "status.outageRow", defaultValue: "Continued after the outage · \("12:00")", bundle: tr), "Kesintiden sonra devam etti · 12:00")
        XCTAssertEqual(approveWords(macLang: "tr").button, "Onayla"); XCTAssertEqual(calloutLabel("running", macLang: "tr"), "Süren işler")
        // String(localized:) follows the Mac, not the phone.
        let saved = uiStrings; defer { uiStrings = saved }
        uiStrings = tr; XCTAssertEqual(String(localized: "Settings"), "Ayarlar")
        uiStrings = en; XCTAssertEqual(String(localized: "Settings"), "Settings")
    }
}

/// Damon's `[quiet]` reply leaves no trace on the phone (2026-11-19): the same text rule as the Mac (index.js quietReply,
/// client.js quietText; one table: test/fixtures/quiet-replies.json), and a quiet turn end gives no alert and no buzz.
/// The notification text (2026-11-24): the Mac's pushText and damonPushWords on the shared tables
/// (test/fixtures/push-text.json, test/fixtures/quiet-replies.json `push`).
final class PushTextTests: XCTestCase {
    func testPushTextMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/push-text.json")
        let table = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)
        let cases = try XCTUnwrap(table["cases"] as? [J]), approval = try XCTUnwrap(table["approval"] as? String)
        XCTAssertGreaterThanOrEqual(cases.count, 20)
        for c in cases { XCTAssertEqual(pushText(c["text"] as? String ?? "", approval: approval), c["push"] as? String, c["text"] as? String ?? "") }
        // A long line is cut first (the gateway's PUSH_LINE), so it costs no time (review 2026-11-24).
        let start = Date(), long = pushText(String(repeating: "[", count: 100_000), approval: approval)
        XCTAssertLessThan(Date().timeIntervalSince(start), 1); XCTAssertEqual(long.unicodeScalars.count, 2000)
    }
    /// A reminder delivery: the Mac's reminderDelivery on the shared table (test/fixtures/reminder-deliveries.json), and
    /// only a scheduled prompt of the newest turn makes Damon's alert a reminder (the Mac's reminderRun).
    func testReminderMatchesTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/reminder-deliveries.json")
        let table = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)
        let cases = try XCTUnwrap(table["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 10)
        for c in cases { XCTAssertEqual(reminderDelivery(c["text"] as? String ?? ""), c["reminder"] as? Bool, c["text"] as? String ?? "") }
        let yes = try XCTUnwrap(cases.first { $0["reminder"] as? Bool == true }?["text"] as? String)
        let msg = { (kind: String, text: String) -> J in ["type": "user/message", "data": ["source": ["kind": kind], "content": [["type": "text", "text": text]]]] }
        let start: J = ["type": "turn/start"], end: J = ["type": "turn/end"]
        XCTAssertTrue(reminderTurn([start, msg("schedule", yes)]), "the turn's scheduled prompt is a reminder")
        XCTAssertFalse(reminderTurn([start, msg("user", yes)]), "a typed text is not a delivery")
        XCTAssertFalse(reminderTurn([start, msg("schedule", yes), end, start, msg("schedule", "[SCHEDULE REMINDER]\nreminder_prompt_json: \"Sabah özeti\"")]), "only the newest turn")
    }
    func testDamonWordsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/quiet-replies.json")
        let table = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)
        let turns = try XCTUnwrap(table["turns"] as? [J]), steered = try XCTUnwrap(table["steered"] as? [J])
        XCTAssertGreaterThanOrEqual(steered.count, 5)
        var seq = 0
        func ev(_ type: String, _ data: J = [:]) -> J { seq += 1; return ["seq": seq, "type": type, "data": data] }
        // A step is a list of blocks (one assistant message), or a string: a message that you typed into the running turn.
        for t in turns + steered {
            let steps = t["steps"] as? [Any] ?? []
            let log = [ev("turn/start"), ev("user/message", ["source": ["kind": "composer-plus-assistant-news"], "content": [["type": "text", "text": "news"]]])]
                + steps.map { step -> J in
                    if let typed = step as? String {
                        let source: J = typed.hasPrefix("@") ? ["kind": String(typed.dropFirst())] : ["kind": "user", "rpcId": "r"]
                        return ev("user/message", ["source": source, "content": [["type": "text", "text": typed]]])
                    }
                    return ev("assistant/message", ["message": ["content": (step as? [String] ?? []).map { b -> J in b == "tool" ? ["type": "tool-call", "id": "c", "name": "chats_list"] : b == "think" ? ["type": "reasoning", "text": "Look."] : ["type": "text", "text": b] }]])
                }
            XCTAssertEqual(damonWords(log, reason: "completed"), t["push"] as? String, "\(steps)")
        }
        // Item C of 2026-11-27 (review 1): a message with two identical text blocks pushes its text once (test/quiet-replies.test.mjs).
        let twice = ev("assistant/message", ["message": ["content": [["type": "reasoning", "text": "Look."], ["type": "text", "text": "**Rapor hazır.** Ayrıntı."], ["type": "text", "text": "**Rapor hazır.** Ayrıntı."]]]])
        XCTAssertEqual(damonWords([ev("turn/start"), twice], reason: "completed"), "**Rapor hazır.** Ayrıntı.")
        // A failed turn: the DSH error alert only. A stopped turn: its words, never a partial text or [quiet].
        let cut = ev("assistant/message", ["interrupted": true, "message": ["content": [["type": "text", "text": "Half a sent"]]]])
        XCTAssertNil(damonWords([ev("turn/start"), ev("assistant/message", ["message": ["content": [["type": "text", "text": "Deploy failed."]]]])], reason: "error"))
        XCTAssertEqual(damonWords([ev("turn/start"), cut], reason: "aborted"), "")
        XCTAssertEqual(damonWords([ev("turn/start"), ev("assistant/message", ["message": ["content": [["type": "text", "text": "[quiet]"]]]])], reason: "aborted"), "")
    }
    /// The local alert: your name for the Mac, the project, no Damon title twice, plain text.
    /// The alert's title is what happened; the event's own word only when the detail is empty.
    func testAlertTitle() {
        XCTAssertEqual(alertTitle("Turn finished", "**Bitti:** [PR #12](https://x) alındı."), "Bitti: PR #12 alındı.")
        XCTAssertEqual(alertTitle("Approval needed", "`npm test`"), "npm test")
        XCTAssertEqual(alertTitle("Turn finished", "  \n "), "Turn finished")
        XCTAssertEqual(alertTitle("DSH error", "> [!PROBLEM] Canlı derleme hata verdi."), "Canlı derleme hata verdi.")
    }
}

final class QuietReplyTests: XCTestCase {
    func testQuietRepliesMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/quiet-replies.json")
        let cases = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["cases"] as? [J])
        XCTAssertGreaterThanOrEqual(cases.count, 10)
        for c in cases {
            let text = c["text"] as? String ?? ""
            XCTAssertEqual(quietReply(text), c["quiet"] as? Bool, text)
            // The chat view uses the same rule: a quiet reply goes, any other reply stays - with or without
            // "Assistant messages only" (the setting was off when a [quiet] card showed, 2026-12-07).
            let one = [Line(kind: .assistant, text: text)]
            XCTAssertEqual(botLines(one).count, (c["quiet"] as? Bool == true) ? 0 : 1, text)
            XCTAssertEqual(shownLines(one, messagesOnly: false).count, (c["quiet"] as? Bool == true) ? 0 : 1, text)
        }
        XCTAssertEqual(shownLines([Line(kind: .user, text: "[quiet]")], messagesOnly: false).count, 1, "a user's own text stays")
    }
    /// Card mode: the Mac's chat hidden behind its cards - only cards stay, your messages and the turn/step rows go.
    func testCardModeLines() {
        let user = Line(kind: .user, text: "selam")
        let answer = Line(kind: .assistant, text: "Merhaba.")
        let quiet = Line(kind: .assistant, text: "[quiet]")
        let tool = Line(kind: .tool, text: "read x", tool: "read")
        let turn = Line(kind: .turn, text: "Completed in 5s")
        XCTAssertEqual(cardModeLines([user, answer, quiet, tool, turn]).map(\.text), ["Merhaba."])
        XCTAssertEqual(cardModeLines([Line(kind: .error, text: "boom")]).map(\.text), ["boom"], "an error is a card")
        // Show the chat: everything comes back (and so no card mark is drawn).
        XCTAssertEqual(damonShownLines([user, answer, quiet, tool, turn], messagesOnly: false, chatShown: true).map(\.text), ["selam", "Merhaba.", "read x", "Completed in 5s"])
        XCTAssertEqual(damonShownLines([user, answer], messagesOnly: false, chatShown: false).map(\.text), ["Merhaba."])
    }
    /// A turn that ends with only `[quiet]`: a text sent with a tool call shows only after the turn's first Auto review
    /// denial or when it is a result line (client.js hushedShown; one table: quiet-replies.json `hushed`, also read by test/reply-cards.test.mjs).
    func testHushedTurnsMatchTheMac() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../test/fixtures/quiet-replies.json")
        let h = try XCTUnwrap((try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? J)?["hushed"] as? J)
        let denials = try XCTUnwrap(h["denials"] as? [String]), turns = try XCTUnwrap(h["turns"] as? [J])
        XCTAssertGreaterThanOrEqual(turns.count, 5)
        for t in turns {
            var lines: [Line] = []
            for s in t["steps"] as? [[Any]] ?? [] {
                lines.append(Line(kind: .assistant, text: s[0] as? String ?? ""))
                if let i = s[1] as? Int { lines.append(Line(kind: .tool, text: "bash", output: denials[i], failed: true)) }
                else if s[1] is String { lines.append(Line(kind: .tool, text: "bash", output: "{\"ok\":true}")) }
            }
            lines.append(Line(kind: .turn, text: "Completed"))
            XCTAssertEqual(botLines(lines).map(\.text), t["shown"] as? [String], "\(t["steps"] ?? "")")
            // The chat rows (Furkan, 2026-11-27: "sessiz turda ara satırlar da gizlensin"): only the shown texts, as the
            // Mac's chat (hushedRowKeys, test/assistant-subagent-rows.test.mjs reads this table). botLines drops the turn
            // line, so nothing folds.
            let rows = chatRows(botLines(lines), open: [], running: false).compactMap { r -> String? in if case .line(let l) = r, l.kind == .assistant { l.text } else { nil } }
            XCTAssertEqual(rows, t["shown"] as? [String], "chat rows: \(t["steps"] ?? "")")
        }
        // Review 5: in the running turn (no `.turn` line yet) a text sent with a tool call that asks nothing waits for the
        // turn's end, as on the Mac (client.js replyCardsOf, "a running turn: no card for its denial line yet"); a text that
        // asks you (Senden) and a text without a tool call show at once; an ended turn before it keeps its lines.
        let done = [Line(kind: .user, text: "news"), Line(kind: .assistant, text: "Bitti."), Line(kind: .turn, text: "Completed")]
        let running = done + [Line(kind: .user, text: "copy it"), Line(kind: .assistant, text: "Kopyalıyorum, alt ajana verdim."), Line(kind: .tool, text: "bash", output: denials[1], failed: true),
                              Line(kind: .assistant, text: "Senden: portu aç."), Line(kind: .tool, text: "bash"), Line(kind: .assistant, text: "Bakıyorum.")]
        XCTAssertEqual(botLines(running).map(\.text), ["news", "Bitti.", "copy it", "Senden: portu aç.", "Bakıyorum."])
        // 2026-11-27: a result line (bold first line) with a tool call in the running turn also waits for the turn's end.
        XCTAssertEqual(botLines(done + [Line(kind: .assistant, text: "**Mail gönderildi.** Ali'ye gitti."), Line(kind: .tool, text: "bash")]).map(\.text), ["news", "Bitti."])
    }
    /// Duplicate cards (2026-11-27): dsh logs the text that a stop or a DSH quit cut as `assistant/message` with
    /// `interrupted: true`; Resume then writes the whole reply. The cut text is a plain row (the Mac's chat draws it with
    /// its Stopped mark), not a card, so the reply has one card (client.js replyCardsOf takes only settled steps).
    @MainActor func testCutTextIsNoCard() {
        let c = Client(); c.setAssistantIdForTest("damon"); c.current = "damon"
        let text = { (seq: Int, t: String, cut: Bool) -> J in
            ["type": "assistant/message", "seq": seq, "time": 1_764_140_000_000 + seq * 1000, "data": ["message": ["content": [["type": "text", "text": t]]], "interrupted": cut]] }
        c.replaySnapshot([["type": "turn/start", "seq": 1, "data": J()], ["type": "user/message", "seq": 2, "data": ["content": "prosogutma?", "source": ["kind": "user"]]],
                          text(3, "**prosogutma bitti.** Rap", true), ["type": "turn/end", "seq": 4, "data": ["reason": ["kind": "aborted", "reason": ["kind": "disposed"]]]],
                          ["type": "turn/start", "seq": 5, "data": J()], ["type": "user/message", "seq": 6, "data": ["content": "Continue.", "source": ["kind": "composer-plus-resume"]]],
                          text(7, "**prosogutma bitti.** Rapor hazır.", false), ["type": "turn/end", "seq": 8, "data": ["reason": ["kind": "completed"]]]])
        let lines = botLines(c.transcript)
        XCTAssertEqual(lines.filter { $0.kind == .assistant }.compactMap(\.seq), [3, 7], "the cut text stays as a row")
        XCTAssertEqual(replyCards(lines).map(\.id), ["7"], "one card: the resumed reply")
        XCTAssertEqual(replyCards(chatRows(lines, open: [], running: false)).map(\.id), ["7"])
    }
    /// The push rule keeps its empty-reply case; a failed turn is never quiet.
    func testQuietTurn() {
        XCTAssertTrue(quietTurn(reply: " [QUIET]\n", reason: "completed"))
        XCTAssertTrue(quietTurn(reply: "", reason: "completed"))
        XCTAssertFalse(quietTurn(reply: "[quiet]", reason: "error"))
        XCTAssertFalse(quietTurn(reply: "The deploy failed.", reason: "completed"))
    }
    /// Damon's turn is read from the chat's log, as on the Mac: an older typed turn with a real reply, then the news turn
    /// and its steps. Only the newest turn counts, and a rollback that withdrew an older turn's end does not join its text.
    func testDamonWordsReadTheNewestTurn() throws {
        var seq = 0
        func ev(_ type: String, _ data: J = [:], _ extra: J = [:]) -> J { seq += 1; return ["seq": seq, "type": type, "data": data].merging(extra) { a, _ in a } }
        func say(_ text: String) -> J { ev("assistant/message", ["message": ["content": [["type": "text", "text": text]]]]) }
        func user(_ kind: String, _ text: String) -> J { ev("user/message", ["source": ["kind": kind], "content": [["type": "text", "text": text]]]) }
        let older = [ev("turn/start"), user("user", "Deploy."), say("Deploying now."), user("user", "steer"), say("Done."), ev("turn/end", ["reason": ["kind": "completed"]])]
        let marker = ev("user/message", ["source": ["kind": rollbackSource]], ["sourceEventSeqs": [4]])
        let newest = [ev("turn/start"), user("composer-plus-assistant-news", "news"), say("[quiet]"), ev("turn/end", ["reason": ["kind": "completed"]])]
        XCTAssertNil(damonWords(older + newest, reason: "completed"), "an older turn's reply is not the words")
        XCTAssertNil(damonWords(older + [marker] + newest, reason: "completed"), "the withdrawn half of an older turn does not count")
        // Your own turn keeps the strict rule; a subagent's notice starts a part of its own.
        XCTAssertNil(damonWords([ev("turn/start"), user("user", "Teşekkürler"), say("Not aldım."), say("[quiet]")], reason: "completed"))
        XCTAssertNil(damonWords([ev("turn/start"), user("user", "ok"), say("Done. [quiet]")], reason: "completed"))
        XCTAssertEqual(damonWords([ev("turn/start"), user("user", "Fix it."), say("Fixed the login.")], reason: "completed"), "Fixed the login.")
        // A failed turn with no text: no words from an older turn.
        XCTAssertNil(damonWords(older + [ev("turn/start"), ev("assistant/message", ["message": ["content": [["type": "tool-call", "id": "c", "name": "bash"]]]]), ev("turn/end", ["reason": ["kind": "error"]])], reason: "error"))
    }
}
