// Tether views. State and networking live in Core.swift (Client).
import SwiftUI
import PhotosUI
import AVFoundation
import UserNotifications

/// iOS gives the APNs device token only to an app delegate: it goes to the Client, which sends it to the Mac.
final class AppDelegate: NSObject, UIApplicationDelegate {
    var onToken: ((String) -> Void)?
    var onTokenError: ((String) -> Void)?
    /// The reminder alert's category (the gateway's `category: reminder`, Tether's own reminder alert): its title
    /// (Reminder) shows also on a Lock Screen that hides previews.
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().setNotificationCategories([UNNotificationCategory(identifier: "reminder", actions: [], intentIdentifiers: [], options: [.hiddenPreviewsShowTitle])])
        return true
    }
    func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        onToken?(token.map { String(format: "%02x", $0) }.joined())
    }
    // No token (no push entitlement, no network): Tether keeps its local notifications, Settings shows why, and the next
    // connection asks again.
    func application(_ app: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        onTokenError?(error.localizedDescription)
    }
}

@main struct DSHMobileApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var client = Client()
    @StateObject private var lock = AppLock()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            // Tether's words in the Mac's Composer Plus language (Localizable.xcstrings: en, tr).
            Root().environmentObject(client).environmentObject(lock).environment(\.locale, client.uiLocale)
                .onAppear {
                    delegate.onToken = { [weak client] t in client?.pushToken(t) }
                    delegate.onTokenError = { [weak client] e in client?.pushFailed(e) }
                }
                .background(LockWindow(lock: lock, locale: client.uiLocale))
                .onChange(of: phase, initial: true) { _, p in
                    lock.phase(p == .active ? .active : p == .inactive ? .inactive : .background)
                    if p == .active { client.browse(); client.wake() }
                }
                // tether://tailscale/<ok|error|cancel>: the Tether Tailscale Shortcut finished and bounced back here.
                // tether://pair?…: the Mac's pairing code, opened from the Camera app; it asks before it connects.
                .onOpenURL { u in
                    guard u.scheme == "tether" else { return }
                    if u.host == "tailscale" { client.tailscaleReturned(u) } else if u.host == "pair" { client.openPairLink(u) }
                }
        }
    }
}

/// The app lock's cover: its own window above the app's window, so it also hides sheets (an approval, a pairing) and
/// the keyboard. A SwiftUI overlay on Root would sit below an open sheet.
struct LockWindow: UIViewRepresentable {
    @ObservedObject var lock: AppLock
    let locale: Locale
    final class Holder { var window: UIWindow?; var host: UIHostingController<AnyView>?; var locale: Locale? }
    func makeCoordinator() -> Holder { Holder() }
    func makeUIView(context: Context) -> UIView { UIView(frame: .zero) }
    func updateUIView(_ view: UIView, context: Context) {
        let h = context.coordinator, covered = lock.covered
        DispatchQueue.main.async {
            guard let scene = view.window?.windowScene else { return }
            if h.window == nil {
                let w = UIWindow(windowScene: scene)
                w.windowLevel = .alert + 1
                w.backgroundColor = .clear
                let host = UIHostingController(rootView: AnyView(LockView(lock: lock).environment(\.locale, locale)))
                host.view.backgroundColor = .clear
                host.view.accessibilityViewIsModal = true // VoiceOver reads only the lock screen, not the chats below
                w.rootViewController = host
                h.window = w; h.host = host; h.locale = locale
            } else if h.locale != locale { h.locale = locale; h.host?.rootView = AnyView(LockView(lock: lock).environment(\.locale, locale)) } // only a new language draws it again
            // The lock screen takes the keys (VoiceOver, keyboard) only while it shows.
            if covered { h.window?.isHidden = false; h.window?.makeKeyAndVisible() }
            else if h.window?.isHidden == false { h.window?.isHidden = true; view.window?.makeKey() }
        }
    }
}

struct LockView: View {
    @ObservedObject var lock: AppLock
    var body: some View {
        ZStack {
            Rectangle().fill(.regularMaterial).ignoresSafeArea()
            if lock.locked {
                VStack(spacing: 16) {
                    Image(systemName: "lock.fill").font(.system(size: 44)).foregroundStyle(.secondary).accessibilityHidden(true)
                    Text("Tether is locked").font(.title2.bold())
                    if let m = lock.message { Text(m).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center).padding(.horizontal, 32) }
                    Button { Task { await lock.unlock() } } label: { Label("Unlock", systemImage: lockIcon).padding(.horizontal, 8) }
                        .buttonStyle(.borderedProminent).disabled(lock.asking)
                }
            }
        }
    }
    private var lockIcon: String { AppLock.kind == .faceID ? "faceid" : AppLock.kind == .touchID ? "touchid" : "lock.open" }
}

struct Root: View {
    @EnvironmentObject var c: Client
    var body: some View {
        Group {
            if c.pairing == nil { PairView() } else {
                // Assistant apart from chats: the assistant chat's row is not in Sessions, so its tab says when it waits for you or has a new reply.
                let bot = c.assistantApart ? assistantMark(c.botId, sessions: c.sessions, busy: [], waiting: c.waitingChats, finished: c.finished) : nil
                // With the Assistant off on the Mac, the middle tab starts a quick chat instead (Furkan, 2026-12-07).
                let damonTab = c.assistantTab
                TabView(selection: $c.tab) {
                    SessionsView().tabItem { Label("Sessions", systemImage: "bubble.left.and.bubble.right") }.badge(c.finished.count).tag(Client.Tab.sessions)
                    Group {
                        if damonTab { AssistantTab() } else { QuickChatTab() }
                    }
                    .tabItem { Label(damonTab ? assistantName : String(localized: "Quick chat"), systemImage: damonTab ? "sparkles" : "bolt.bubble") }
                    .badge(damonTab && bot != nil ? 1 : 0).tag(Client.Tab.assistant)
                    SettingsView().tabItem { Label("Settings", systemImage: "gear") }.tag(Client.Tab.settings)
                }
                // a new view tree per Mac: no scroll position, search text or sheet of one Mac stays on screen for another
                .id(c.activeFp)
                .sheet(item: Binding(get: { c.prompts.first }, set: { _ in })) { PromptSheet(p: $0).interactiveDismissDisabled() }
                .sheet(isPresented: $c.addingMac) { PairView(adding: true) }
                .alert(Text(c.renamingMac?.label == nil ? "Name this Mac" : "Rename Mac"), isPresented: Binding(get: { c.renamingMac != nil }, set: { if !$0 { c.renamingMac = nil } }), presenting: c.renamingMac) { p in
                    TextField("Name", text: $c.renameText)
                    Button("Save") { c.renameMac(p.fp, c.renameText) }
                    Button("Cancel", role: .cancel) {}
                } message: { p in
                    Text("Tether shows this name for the Mac, only on this iPhone. Leave it empty to use the Mac's own name: \(p.mac ?? p.host).")
                }
            }
        }
        // every Form/List/ScrollView: dragging the content closes the keyboard
        .scrollDismissesKeyboard(.interactively)
        // non-blocking: errors are mostly transient (link drops, busy session), so a toast beats a modal that stalls the screen
        .overlay(alignment: .top) {
          VStack(spacing: 6) {
            if let e = c.error {
                Label(toastText(e), systemImage: "exclamationmark.circle.fill").font(.footnote).foregroundStyle(.primary)
                    .lineLimit(2).multilineTextAlignment(.leading)
                    .padding(.horizontal, 14).padding(.vertical, 10)
                    .background(.regularMaterial, in: Capsule()).shadow(color: .black.opacity(0.12), radius: 8, y: 2)
                    .padding(.horizontal, 16).padding(.top, 6)
                    .onTapGesture { c.error = nil }
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .task(id: e) { try? await Task.sleep(for: .seconds(5)); if c.error == e { c.error = nil } }
                    .accessibilityAddTraits(.isStaticText).accessibilityHint(Text("Tap to dismiss"))
            }
            WaitPill()
          }
        }
        .animation(.snappy, value: c.error)
        .animation(.snappy, value: c.waitShown)
    }
}

/// "Waiting for your Mac…" while an action waits for the Mac's answer longer than a moment (a quick answer shows
/// nothing). It does not take taps: the screen stays usable.
struct WaitPill: View {
    @EnvironmentObject var c: Client
    var body: some View {
        if waitPillShown(c.waitShown, c.state) {
            HStack(spacing: 8) { ProgressView().controlSize(.small); Text("Waiting for your Mac…") }
                .font(.footnote).foregroundStyle(.secondary)
                .padding(.horizontal, 14).padding(.vertical, 8)
                .background(.regularMaterial, in: Capsule()).shadow(color: .black.opacity(0.12), radius: 8, y: 2)
                .transition(.move(edge: .top).combined(with: .opacity))
                .accessibilityElement(children: .combine)
                .allowsHitTesting(false)
        }
    }
}

/// DSH desktop's "Running" mark (its StateDot "ongoing"): a faint ring with an arc that turns. Green means
/// "Completed" there, so a running chat must not be green here.
struct RunningSpinner: View {
    var size: CGFloat = 14
    @Environment(\.accessibilityReduceMotion) private var still
    var body: some View {
        ZStack {
            Circle().stroke(lineWidth: 2).opacity(0.25)
            // Core Animation turns the arc in the render server: the app draws nothing per frame. A TimelineView
            // redrew SwiftUI each frame for each spinner (most of the main thread on Sessions, measured on an iPhone
            // 13); a repeatForever animation also moves the row in a List when it appears.
            SpinArc(still: still)
        }
        .padding(1)
        // Color.secondary, not .secondary: inside a Button the hierarchical style turns into the blue tint
        .foregroundStyle(Color.secondary)
        .frame(width: size, height: size)
    }
}

/// The turning arc of RunningSpinner: a 30% arc from the top, one turn in 1.5 s; still with Reduce Motion.
private struct SpinArc: UIViewRepresentable {
    let still: Bool
    func makeUIView(context: Context) -> ArcView { ArcView() }
    func updateUIView(_ v: ArcView, context: Context) { if v.still != still { v.still = still } }
    final class ArcView: UIView {
        private let arc = CAShapeLayer()
        var still = false { didSet { spin() } }
        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            arc.fillColor = nil; arc.lineWidth = 2; arc.lineCap = .round; arc.strokeEnd = 0.3
            layer.addSublayer(arc)
            registerForTraitChanges([UITraitUserInterfaceStyle.self, UITraitAccessibilityContrast.self]) { (v: ArcView, _: UITraitCollection) in v.setNeedsLayout() }
        }
        required init?(coder: NSCoder) { nil }
        override func layoutSubviews() {
            super.layoutSubviews()
            arc.frame = bounds
            let r = max(0, min(bounds.width, bounds.height) / 2 - 1)
            arc.path = UIBezierPath(arcCenter: CGPoint(x: bounds.midX, y: bounds.midY), radius: r, startAngle: -.pi / 2, endAngle: 1.5 * .pi, clockwise: true).cgPath
            arc.strokeColor = UIColor.secondaryLabel.resolvedColor(with: traitCollection).cgColor
        }
        override func didMoveToWindow() { super.didMoveToWindow(); spin() }
        private func spin() {
            arc.removeAnimation(forKey: "turn")
            guard window != nil, !still else { return }
            let a = CABasicAnimation(keyPath: "transform.rotation.z")
            a.fromValue = 0; a.toValue = 2 * Double.pi; a.duration = 1.5; a.repeatCount = .infinity
            a.isRemovedOnCompletion = false // it keeps turning after the app was in the background
            arc.add(a, forKey: "turn")
        }
    }
}

/// Project status marker (Composer Plus), the same marks as a chat row: waiting hand, green dot, spinner.
struct ProjectMarkView: View {
    let mark: ProjectMark
    var body: some View {
        switch mark {
        case .waiting: Image(systemName: "hand.raised.fill").font(.caption).foregroundStyle(.orange).accessibilityLabel("A chat is waiting for you")
        case .done: Circle().fill(.green).frame(width: 8, height: 8).accessibilityLabel("A chat finished")
        case .running(let n): RunningSpinner(size: 12).accessibilityLabel(Text("\(n) chat(s) running"))
        }
    }
}

/// Small connection badge shown in navigation bars.
struct ConnBadge: View {
    @EnvironmentObject var c: Client
    var body: some View {
        Circle().fill(c.state == .connected ? .green : c.state == .off ? .red : .orange).frame(width: 9, height: 9)
            .accessibilityLabel(Text(LocalizedStringKey(c.state.rawValue)))
    }
}

/// Top-left of every tab: the connection badge and the Mac on screen. Tap to switch to another paired Mac or add one;
/// with exactly two Macs, a tap switches to the other one at once (Add a Mac… is then in Settings › Macs). Press and hold
/// the name to rename the Mac on screen. Any number of Macs; only the one on screen is connected.
/// ponytail: a Menu takes the long press for itself (it opens the same menu), so a tap opens this menu by hand and
/// the press and hold opens the rename box. Upgrade if SwiftUI gives Menu its own long-press action.
struct MacPicker: View {
    @EnvironmentObject var c: Client
    /// In Damon's chat: a switch opens that Mac's Damon chat (`openDamon`), and the label names both Macs.
    var damon = false
    @State private var menu = false
    var body: some View {
        // The release after a press and hold can also fire this action, or not: the open rename box (which Save and
        // Cancel both clear) tells them apart, so no flag can stay set and eat the next tap.
        let other = otherMac(c.pairings, active: c.activeFp)
        Button {
            guard c.renamingMac == nil else { return }
            if let other { UISelectionFeedbackGenerator().selectionChanged(); pick(other.fp) } else { menu = true }
        } label: {
            HStack(spacing: 6) {
                ConnBadge()
                Text(c.pairing?.title ?? "").font(.subheadline.weight(.semibold)).lineLimit(1).frame(maxWidth: damon ? 90 : 150, alignment: .leading)
                // Two Macs: the arrows say that a tap swaps them; more (or one): the menu.
                Image(systemName: other == nil ? "chevron.down" : "arrow.left.arrow.right").font(.caption2.weight(.bold)).foregroundStyle(.secondary)
                if damon, let other { Text(other.title).font(.subheadline).foregroundStyle(.secondary).lineLimit(1).frame(maxWidth: 90, alignment: .leading) }
            }
            .foregroundStyle(.primary)
        }
        .simultaneousGesture(LongPressGesture(minimumDuration: 0.5).onEnded { _ in rename() })
        .confirmationDialog("Mac", isPresented: $menu) {
            ForEach(c.pairings) { p in
                Button(p.fp == c.activeFp ? "✓ \(p.title)" : p.title) { pick(p.fp) }
            }
            Button("Add a Mac…") { c.addingMac = true }
        }
        .accessibilityLabel("Mac")
        .accessibilityValue(Text("\(c.pairing?.title ?? ""), \(String(localized: String.LocalizationValue(c.state.rawValue)))"))
        .accessibilityHint(other.map { Text("Switches to \($0.title). Press and hold to rename this Mac.") } ?? Text("Switches to another Mac. Press and hold to rename it."))
        // VoiceOver has no press and hold here: the rename stays one action away.
        .accessibilityAction(named: Text("Rename")) { rename() }
    }
    private func pick(_ fp: String) { if damon { c.openDamon(on: fp) } else { c.switchMac(fp) } }
    private func rename() {
        guard let p = c.pairing else { return }
        menu = false
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        c.renamingMac = p
    }
}

/// Full-screen stand-in while the Mac is unreachable: nothing stale is shown, and off Wi‑Fi the one obvious action is
/// turning Tailscale on (the Shortcut connects it and comes straight back).
struct OfflineView: View {
    @EnvironmentObject var c: Client
    var body: some View {
        let remote = !c.onWiFi && c.pairing?.ts != nil
        ContentUnavailableView {
            Label(c.state == .reconnecting ? "Connecting to your Mac…" : "Not connected", systemImage: remote ? "network.slash" : "wifi.slash")
        } description: {
            Text(c.upstreamText ?? lostHint(onWiFi: c.onWiFi, hasTailnet: c.pairing?.ts != nil))
        } actions: {
            if offersTailscale(onWiFi: c.onWiFi, hasTailnet: c.pairing?.ts != nil) {
                Button { c.openTailscale() } label: { Label("Open Tailscale", systemImage: "point.3.connected.trianglepath.dotted") }
                    .buttonStyle(.borderedProminent)
                if !c.tsReady, c.tailscaleInstalled { TailscaleShortcutLink().font(.footnote) }
            }
            Button("Retry") { c.reconnect() }
            // The Mac made a new certificate (or this pairing was removed there): a new code is the fix.
            Button("Scan a new code") { c.addingMac = true }.font(.footnote)
        }
    }
}

/// Hands the bundled, signed "Tether Tailscale" Shortcut to the share sheet; picking Shortcuts adds it in one tap.
struct TailscaleShortcutLink: View {
    var body: some View {
        if let u = Bundle.main.url(forResource: tsShortcutName, withExtension: "shortcut") {
            ShareLink(item: u) { Label("Add the Tailscale shortcut", systemImage: "square.and.arrow.down") }
        }
    }
}

/// Says what is wrong with the link to the Mac, with a retry. Empty when all is well.
struct ConnBanner: View {
    @EnvironmentObject var c: Client
    @State private var slow = false
    var body: some View {
        // first connect stays quiet (badge shows it) until it hangs; a lost link earns a banner
        let lost = lostHint(onWiFi: c.onWiFi, hasTailnet: c.pairing?.ts != nil)
        let msg = c.upstreamText ?? (showsLostHint(c.state, slow: slow) ? lost : nil)
        Group { if let msg {
            HStack(spacing: 10) {
                if c.state == .reconnecting { ProgressView().controlSize(.small) } else { Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange).accessibilityHidden(true) }
                Text(msg).font(.footnote).frame(maxWidth: .infinity, alignment: .leading)
                // away from the Mac's network the fix is almost always "turn Tailscale on": one tap instead of leaving to find the app
                if c.upstreamText == nil, offersTailscale(onWiFi: c.onWiFi, hasTailnet: c.pairing?.ts != nil) { Button("Tailscale") { c.openTailscale() }.font(.footnote.bold()).buttonStyle(.borderless) }
                Button("Retry") { c.reconnect() }.font(.footnote.bold()).buttonStyle(.borderless)
            }
            .padding(.horizontal, 14).padding(.vertical, 9)
            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
            .padding(.horizontal, 12).padding(.top, 4)
            .accessibilityElement(children: .contain) // keep Retry its own VoiceOver target
        } }
        .task(id: c.state) { slow = false; if c.state == .connecting { try? await Task.sleep(for: .seconds(8)); if !Task.isCancelled { slow = true } } }
    }
}

// MARK: - Pairing

/// First screen and the "Add a Mac" sheet. One clear action (scan), what happens on the Mac, then a status card
/// that follows the pairing: code read → waiting for Approve → connected, or what went wrong and what to do.
struct PairView: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    /// Shown as a sheet from the Mac picker to pair one more Mac; the Macs already paired stay.
    var adding = false
    @State private var scanning = false
    @State private var pasting = false
    @State private var pasted = ""
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    if c.pairPhase != .idle { PairStatusCard() }
                    else if let inv = c.linkInvite { LinkConfirmCard(inv: inv) }
                    else { intro }
                }
                .padding(.horizontal, 22).padding(.top, adding ? 8 : 28).padding(.bottom, 32)
                .animation(.snappy, value: c.pairPhase)
            }
            .scrollBounceBehavior(.basedOnSize)
            .navigationTitle(adding ? "Add a Mac" : "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { if adding { ToolbarItem(placement: .cancellationAction) { Button("Close") { c.cancelPair(); dismiss() } } } }
            // A swipe must not hide a pairing that still waits for Approve; Close cancels it on purpose.
            .interactiveDismissDisabled(c.pairPhase.busy)
            .onDisappear { if adding { c.resetPair(); c.linkInvite = nil } }
            .sheet(isPresented: $scanning) { ScanSheet { s in scanning = false; use(s) } }
            .alert("Paste pairing link", isPresented: $pasting) {
                TextField("tether://pair?…", text: $pasted).autocorrectionDisabled().textInputAutocapitalization(.never)
                Button("Connect") { use(pasted); pasted = "" }
                Button("Cancel", role: .cancel) { pasted = "" }
            } message: { Text("On the Mac, click Copy pairing link under the code. Then paste it here.") }
        }
    }

    private var intro: some View {
        VStack(alignment: .leading, spacing: 22) {
            if !adding {
                VStack(alignment: .leading, spacing: 6) {
                    Image(systemName: "laptopcomputer.and.iphone").font(.system(size: 34, weight: .regular)).foregroundStyle(.tint).padding(.bottom, 6).accessibilityHidden(true)
                    Text("Connect to your Mac").font(.title.bold())
                    Text("Use DeepSeek Harness on your Mac from this iPhone.").foregroundStyle(.secondary)
                }
            }
            VStack(alignment: .leading, spacing: 14) {
                Step(n: 1, text: "On the Mac, open DeepSeek Harness. Click **Mobile connect** at the bottom left. (First time: turn it on in Settings › Composer Plus.)")
                Step(n: 2, text: "Scan the code on the Mac with the button below. The iPhone Camera works too: tap **Open in Tether**.")
                Step(n: 3, text: "Click **Approve** on the Mac.")
            }
            Button { scanning = true } label: { Label("Scan code", systemImage: "qrcode.viewfinder").frame(maxWidth: .infinity).padding(.vertical, 6) }
                .buttonStyle(.borderedProminent).controlSize(.large)
            // Macs already paired are not offered again (same certificate fingerprint).
            let fresh = c.found.values.filter { f in !c.pairings.contains { $0.fp == f.fp } }.sorted { $0.name < $1.name }
            if !fresh.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Macs on this Wi‑Fi").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
                    ForEach(fresh) { f in Label(f.name, systemImage: "laptopcomputer").font(.subheadline) }
                    Text("Scan the code on that Mac to connect.").font(.footnote).foregroundStyle(.secondary)
                }
            }
            Button("Paste a pairing link instead") { pasting = true }.font(.footnote)
            Text("The iPhone and the Mac must be on the same Wi‑Fi, or both on Tailscale.").font(.footnote).foregroundStyle(.secondary)
        }
    }

    func use(_ s: String) {
        guard let inv = parseInvite(s) else { c.error = String(localized: "That isn't a Tether code. Scan the code under Mobile connect on the Mac."); return }
        Task { await c.pair(inv) } // paired: the new Mac is on screen and the sheet closes (Client.adopt)
    }
}

private struct Step: View {
    let n: Int; let text: LocalizedStringKey
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Text("\(n)").font(.footnote.weight(.bold)).frame(width: 22, height: 22).background(Circle().strokeBorder(.tertiary))
            Text(text).fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// The pairing in progress, or how it ended.
private struct PairStatusCard: View {
    @EnvironmentObject var c: Client
    var body: some View {
        VStack(spacing: 16) {
            switch c.pairPhase {
            case .connecting(let mac):
                ProgressView().controlSize(.large).padding(.top, 8)
                Text("Code read").font(.title3.bold())
                Text("Connecting to \(mac)…").foregroundStyle(.secondary).multilineTextAlignment(.center)
                Button("Cancel", role: .cancel) { c.cancelPair() }
            case .waiting(let mac, let until):
                Image(systemName: "hand.tap").font(.system(size: 40)).foregroundStyle(.tint).symbolEffect(.pulse, options: .repeating).accessibilityHidden(true)
                Text("Click Approve on \(mac)").font(.title3.bold()).multilineTextAlignment(.center)
                Text("The Mac shows this iPhone's name. Keep Tether open until you click Approve.").foregroundStyle(.secondary).multilineTextAlignment(.center)
                TimelineView(.periodic(from: .now, by: 1)) { ctx in
                    let s = max(0, Int(until.timeIntervalSince(ctx.date)))
                    Text("\(s / 60):\(String(format: "%02d", s % 60)) left").font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
                }
                Button("Cancel", role: .cancel) { c.cancelPair() }
            case .done(let mac):
                Image(systemName: "checkmark.circle.fill").font(.system(size: 48)).foregroundStyle(.green).symbolEffect(.bounce, value: mac).accessibilityHidden(true)
                Text("Connected to \(mac)").font(.title3.bold()).multilineTextAlignment(.center)
            case .failed(let why):
                Image(systemName: "exclamationmark.triangle.fill").font(.system(size: 40)).foregroundStyle(.orange).accessibilityHidden(true)
                Text("Not connected").font(.title3.bold())
                Text(why).foregroundStyle(.secondary).multilineTextAlignment(.center)
                Button("Try again") { c.resetPair() }.buttonStyle(.borderedProminent)
            case .idle: EmptyView()
            }
        }
        .frame(maxWidth: .infinity).padding(.vertical, 28).padding(.horizontal, 20)
        .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 20))
        .accessibilityElement(children: .contain)
    }
}

/// A tether://pair link from the Camera app: say which Mac, connect only on a tap.
private struct LinkConfirmCard: View {
    @EnvironmentObject var c: Client
    let inv: Invite
    var body: some View {
        VStack(spacing: 14) {
            Image(systemName: "laptopcomputer").font(.system(size: 40)).foregroundStyle(.tint).padding(.top, 6).accessibilityHidden(true)
            Text("Connect to \(c.shownName(inv))?").font(.title3.bold()).multilineTextAlignment(.center)
            // A link can come from any app or web page: show where it points, so a stranger's link stands out.
            Text("\(inv.host) · on your network").font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
            Text("Then click Approve on the Mac.").foregroundStyle(.secondary)
            Button { Task { await c.pair(inv) } } label: { Text("Connect").frame(maxWidth: .infinity).padding(.vertical, 6) }
                .buttonStyle(.borderedProminent).controlSize(.large)
            Button("Cancel", role: .cancel) { c.linkInvite = nil }
        }
        .frame(maxWidth: .infinity).padding(24)
        .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 20))
    }
}

/// Full-screen scanner with a frame, a hint and a close button. A QR that is not a Tether code says so and scanning
/// goes on; a Tether code closes the sheet at once with a tap on the wrist (haptic) and the status card takes over.
struct ScanSheet: View {
    let onCode: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var wrong = false
    var body: some View {
        ZStack {
            QRScanner { s in
                guard parseInvite(s) != nil else { wrong = true; UINotificationFeedbackGenerator().notificationOccurred(.warning); return false }
                UINotificationFeedbackGenerator().notificationOccurred(.success); onCode(s); return true
            }.ignoresSafeArea()
            RoundedRectangle(cornerRadius: 28).strokeBorder(.white.opacity(0.9), lineWidth: 3).frame(width: 250, height: 250).accessibilityHidden(true)
            VStack {
                HStack { Spacer(); Button { dismiss() } label: { Image(systemName: "xmark").font(.headline).padding(12).background(.ultraThinMaterial, in: Circle()) }.accessibilityLabel("Close") }
                Spacer()
                Text(wrong ? "That isn't a Tether code. Point at the code under Mobile connect on the Mac." : "Point at the code on the Mac")
                    .font(.callout.weight(.medium)).multilineTextAlignment(.center)
                    .padding(.horizontal, 16).padding(.vertical, 10).background(.ultraThinMaterial, in: Capsule())
                    .animation(.snappy, value: wrong)
            }
            .padding(20).foregroundStyle(.white)
        }
        .background(.black)
        .task(id: wrong) { if wrong { try? await Task.sleep(for: .seconds(3)); wrong = false } }
    }
}

/// System camera for attaching a fresh photo to the prompt.
struct CameraPicker: UIViewControllerRepresentable {
    let onImage: (Data) -> Void
    @Environment(\.dismiss) private var dismiss
    func makeCoordinator() -> Delegate { Delegate(self) }
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let p = UIImagePickerController(); p.sourceType = .camera; p.delegate = context.coordinator; return p
    }
    func updateUIViewController(_ p: UIImagePickerController, context: Context) {}
    final class Delegate: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ p: CameraPicker) { parent = p }
        func imagePickerController(_ p: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let d = (info[.originalImage] as? UIImage)?.jpegData(compressionQuality: 0.9) { parent.onImage(d) }
            parent.dismiss()
        }
        func imagePickerControllerDidCancel(_ p: UIImagePickerController) { parent.dismiss() }
    }
}

struct QRScanner: UIViewControllerRepresentable {
    /// Returns true when the code was used (scanning stops), false to keep scanning.
    let onCode: (String) -> Bool
    func makeCoordinator() -> Coord { Coord(onCode) }
    func makeUIViewController(context: Context) -> UIViewController {
        let vc = UIViewController(), s = context.coordinator.session
        vc.view.backgroundColor = .black
        guard let dev = AVCaptureDevice.default(for: .video), let input = try? AVCaptureDeviceInput(device: dev), s.canAddInput(input) else {
            let l = UILabel(); l.text = String(localized: "Camera unavailable. Paste the pairing code instead."); l.textColor = .white; l.numberOfLines = 0; l.textAlignment = .center
            l.frame = vc.view.bounds.insetBy(dx: 24, dy: 0); l.autoresizingMask = [.flexibleWidth, .flexibleHeight]; vc.view.addSubview(l)
            return vc
        }
        s.addInput(input)
        let out = AVCaptureMetadataOutput(); s.addOutput(out)
        out.setMetadataObjectsDelegate(context.coordinator, queue: .main); out.metadataObjectTypes = [.qr]
        // preview view's own layer resizes with the sheet, unlike a sublayer sized once to the screen
        let pv = PreviewView(); pv.layer.session = s; pv.layer.videoGravity = .resizeAspectFill; vc.view = pv
        DispatchQueue.global().async { s.startRunning() }
        return vc
    }
    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        override var layer: AVCaptureVideoPreviewLayer { super.layer as! AVCaptureVideoPreviewLayer }
    }
    func updateUIViewController(_ vc: UIViewController, context: Context) {}
    static func dismantleUIViewController(_ vc: UIViewController, coordinator: Coord) { coordinator.session.stopRunning() }
    final class Coord: NSObject, AVCaptureMetadataOutputObjectsDelegate {
        let session = AVCaptureSession(), onCode: (String) -> Bool
        var done = false, lastBad = ""
        init(_ f: @escaping (String) -> Bool) { onCode = f }
        func metadataOutput(_ o: AVCaptureMetadataOutput, didOutput objs: [AVMetadataObject], from: AVCaptureConnection) {
            guard !done, let s = (objs.first as? AVMetadataMachineReadableCodeObject)?.stringValue else { return }
            guard s != lastBad else { return } // the same wrong code stays in view: say it once
            if onCode(s) { done = true } else { lastBad = s }
        }
    }
}

// MARK: - Conversation (pushed from Sessions, so the system back button / edge swipe always leads out)

/// The read state of the Damon chat's cards for one draw: this phone's mark, the newest New card, all cards.
struct CardRead { let mark: ReplyMark?; let newest: String?; let cards: [ReplyCardID] }

struct ConversationView: View {
    @EnvironmentObject var c: Client
    @State private var text = ""
    @State private var picks: [PhotosPickerItem] = []
    @State private var images: [Data] = []
    @State private var preview: UIImage?
    @State private var files: [Attachment] = []
    @State private var importing = false
    @State private var showPhotos = false
    @State private var shooting = false
    /// The chat follows its end: each new row, the keyboard and the cards over the composer keep the last message in
    /// view. A drag up stops it (reading is not moved); ↓, Send, another chat or a drag back to the end start it again.
    @State private var follow = true
    /// A chat that just opened keeps following until it really sits at its end (see `openingFollows`).
    @State private var settling = false
    @State private var creating = false
    /// The chat's actions sheet (the single … button of the top bar).
    @State private var chatMenu = false
    /// The Damon chat: cards only (the Mac's default, its chat hidden behind them) or the whole chat (Show the chat).
    @AppStorage("showDamonChat") private var chatShown = false
    /// The composer's model/permissions/preset/plan/improve sheet.
    @State private var controls = false
    /// The Activity sheet: the bars above the composer that do not show now.
    @State private var activity = false
    /// Queue edit: the queued message whose editor is open.
    @State private var editing: J?
    @State private var showTodos = false
    @State private var renaming = false
    @State private var newTitle = ""
    @State private var goalEditing = false
    @State private var goalText = ""
    @State private var confirmClearGoal = false
    @State private var loadingOlder = false
    /// Damon reply cards, Load earlier: the oldest reply seq that the chat shows (nil: the newest page; `replyPage`).
    @State private var replyFloor: Int?
    /// Load earlier and Open message: the row to scroll to (and to focus with VoiceOver) once a new page is in the list.
    @State private var scrollAfterPage: (id: UUID, anchor: UnitPoint, focus: UUID?)?
    /// The cards of the shown rows, kept while the rows stay the same (a keystroke draws the chat again).
    @State private var cardCache = ReplyCardCache()
    /// The Damon chat's lines, kept while the transcript stays the same (a streaming token draws the chat again).
    @State private var linesCache = DamonLinesCache()
    /// VoiceOver: after the last Load earlier, the newest card that it added (the Mac moves the keyboard focus there).
    @AccessibilityFocusState private var replyFocus: UUID?
    /// Finished turns the user opened. A new chat starts with every finished turn folded, as DSH desktop does.
    @State private var openTurns = Set<UUID>()
    @State private var showChanges = false
    @State private var showIdeas = false
    @State private var showMemory = false
    @State private var showSuggest = false
    @State private var showHandoff = false
    @State private var showSide = false
    @State private var showContext = false
    @State private var showBoard = false
    @State private var deleting = false
    /// Turn rollback: the user row whose ↶ was tapped.
    @State private var rollingBack: Line?
    /// Redo: the rollback marker whose Redo was tapped.
    @State private var redoMarker: Int?
    /// Secret input: the request whose sheet is open.
    @State private var enteringSecret: Client.SecretAsk?
    /// Open message: the row that blinks for 2 s after the jump.
    @State private var marked: UUID?
    /// Find in chat: the search text while the find bar is open (nil = closed), and the current hit.
    @State private var finding: String?
    @State private var findAt = 0
    @FocusState private var findFocused: Bool
    // fallback only: used when the turn/start event carried no time
    @State private var turnStart: Date?
    /// Complete while typing: the Mac's answer for the text `asked`.
    @State private var guess: (asked: String, completion: String)?
    /// Improve prompt: the running ask (a second tap cancels it) and the last applied improvement (for Undo).
    @State private var improving: (id: UUID, task: Task<Void, Never>)?
    @State private var improved: (before: String, after: String)?
    /// The focus names the field (`field`), so `put` gives it to the new field in the same update. A Bool focus that `put`
    /// set while the old field still had it changed nothing, and the old field's removal then closed the keyboard.
    @FocusState private var focusedField: Int?
    private var focused: Bool { focusedField != nil }
    /// Each text that the app writes into the message field makes a new field (`.id`, see `put`).
    @State private var field = 0
    /// With more than one Mac, the chat says which Mac it runs on.
    private var macSubtitle: String { c.pairings.count > 1 ? c.pairing?.title ?? "" : "" }
    /// Damon's chat: the Mac switch takes the place of Back.
    private var damon: Bool { c.current != nil && c.current == c.assistantId }
    /// Damon's Status sheet (title menu → Status).
    @State private var showStatus = false
    var body: some View {
        // no stale chat while unreachable: the Mac is the source of truth and every action would fail anyway
        Group { if c.state == .connected || c.state == .connecting { transcript } else { OfflineView() } }
            .safeAreaInset(edge: .top) {
                VStack(spacing: 0) {
                    if c.state == .connecting { ConnBanner() }
                    // Branch per chat: the chat's git branch, its changes and push state; a tap opens Changes.
                    if let b = c.branch { BranchBar(state: b) { if c.plus.contains("changes") { showChanges = true } } }
                    // No card deck here (Furkan, 2026-11-24: the cards covered the chat). The Approve button is under the reply.
                }
            }
            .navigationTitle(c.currentSess?.title ?? String(localized: "Conversation"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .tabBar)
            .navigationBarBackButtonHidden(damon)
            .toolbar {
                // Damon: Main menu (Sessions, the other chats, Settings) and the Mac switch in place of Back. With two Macs,
                // one tap opens the other Mac's Damon chat; the Damon tab says when that Mac is not connected.
                if damon {
                    ToolbarItemGroup(placement: .topBarLeading) {
                        // The Main menu is a right swipe from the left edge now (Furkan, 2026-12-07); its button is gone.
                        MacPicker(damon: true)
                    }
                } else { ToolbarItem(placement: .topBarTrailing) { ConnBadge() } }
                // One button for every chat action: the grouped sheet (the title menu had 25 items).
                ToolbarItem(placement: .topBarTrailing) {
                    Button { chatMenu = true } label: { Image(systemName: "ellipsis.circle") }.accessibilityLabel(Text("Chat menu"))
                }
            }
            .sheet(isPresented: $chatMenu) { chatMenuSheet }
            .sheet(isPresented: $creating) { NewSessionSheet() }
            .sheet(isPresented: $showChanges) { if let id = c.current { ChangesSheet(sessionId: id, map: c.plus.contains("graph")) } }
            .sheet(isPresented: $showIdeas) { if let id = c.current { IdeasSheet(sessionId: id) } }
            .sheet(isPresented: $showMemory) { MemorySheet(cwd: c.currentSess?.cwd ?? "") }
            .sheet(isPresented: $showSuggest) { if let id = c.current { MemorySuggestSheet(sessionId: id) } }
            .sheet(isPresented: $showHandoff) { if let id = c.current { HandoffSheet(sessionId: id) } }
            .sheet(isPresented: $showSide) { if let id = c.current { SideChatSheet(sessionId: id) } }
            .sheet(isPresented: $showContext) { if let id = c.current { ContextSheet(sessionId: id) } }
            .sheet(isPresented: $showBoard) { BoardSheet(project: boardProjectOf(c.current ?? "", workspaces: c.workspaces)) }
            .sheet(isPresented: $showStatus) { if let id = c.current { StatusSheet(sessionId: id) } }
            // Task board → +: the new chat opened here; its first message went, so the board opens again.
            .onChange(of: c.boardBack) { _, back in if back { c.boardBack = false; showBoard = true } }
            .sheet(item: $rollingBack) { l in RollbackSheet(line: l) { t in if text.isEmpty { put(t, focus: true) } } }
            .sheet(isPresented: Binding(get: { redoMarker != nil }, set: { if !$0 { redoMarker = nil } })) { if let m = redoMarker { RedoSheet(marker: m) } }
            .confirmationDialog("Delete this chat?", isPresented: $deleting, titleVisibility: .visible) {
                Button("Delete", role: .destructive) { if let id = c.current { c.run { try await c.deleteChat(id) } } }
            } message: { Text("“\(c.currentSess?.title ?? "")” stops and its saved history, with its subagent chats, moves to the Trash on your Mac. To get it back, put the folder back and restart DSH.") }
            .alert("Rename session", isPresented: $renaming) {
                TextField("Title", text: $newTitle)
                Button("Save") { if let id = c.current { let t = newTitle; c.run { try await c.rename(id, t) } } }
                    .disabled(cleanTitle(newTitle) == nil)
                Button("Cancel", role: .cancel) {}
            }
            .alert(c.goal == nil ? "Set goal" : "Edit goal", isPresented: $goalEditing) {
                TextField("Objective", text: $goalText, axis: .vertical)
                Button("Save") {
                    let o = goalText.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !o.isEmpty else { return }
                    let has = c.goal != nil
                    c.run { if has { try await c.editGoal(o) } else { try await c.createGoal(o) } }
                }
                Button("Cancel", role: .cancel) {}
            } message: { Text("The agent keeps working toward this until it is complete.") }
            // per-session draft: going back or switching sessions never loses typed text
            .onAppear { text = c.draft(c.current) }
            .onChange(of: c.draftPushed) { put(c.draft(c.current), focus: true) }
            .onChange(of: c.current) { put(c.draft(c.current)); guess = nil; improving?.task.cancel(); improving = nil; improved = nil }
            .onChange(of: text) { c.setDraft(text, c.current) }
            // Complete while typing: ask after a pause; a newer keystroke cancels this task. Typing along the guess needs no ask.
            .task(id: text) {
                if let g = guess, completionRest(typed: text, asked: g.asked, completion: g.completion) != nil { return }
                guess = nil
                guard focused, completable(text) else { return }
                try? await Task.sleep(for: .milliseconds(450))
                guard !Task.isCancelled else { return }
                let asked = text
                if let rest = await c.complete(asked), !Task.isCancelled, text == asked { guess = (asked, rest) }
            }
            // Queue edit: every way out (Save, Cancel, a swipe down, the chat closed) ends the edit, so the queue can change again.
            // Not the sheet's own onDisappear: a picker or a full-screen cover over the sheet can call it while the editor stays open.
            .sheet(isPresented: Binding(get: { editing != nil }, set: { if !$0 { endEdit() } })) { if let editing { QueueEditSheet(item: editing) } }
            .onDisappear { endEdit() }
    }
    private func endEdit() {
        if let id = editing?["id"] as? String { c.endQueueEdit(id) }
        editing = nil
    }

    var transcript: some View {
        ScrollViewReader { proxy in
                // One row list and one search per render: the find tint of each row reads `findIndex`.
                // Assistant messages only: the assistant chat shows no thinking, tool or turn rows.
                // Card mode (the Mac's default): the chat stays behind the cards; Show the chat brings it back.
                let lines = damonLines
                let all = chatRows(lines, open: openTurns, running: c.running)
                // Damon reply cards (Mac assistantReplyCards): this phone's read marks, and Load earlier (`replyPage`): the
                // cards of the newest 8 replies and every unread card first, 8 older replies per tap. No 40 cap: the chat
                // and the cards are one list here, so older replies come from dsh's history (Client.loadOlder).
                // While the find bar is open, every loaded row shows, so each hit can be reached.
                // The cards of the shown rows only: a folded turn's hidden texts are no cards (no New, no count, no cut).
                let cards = damon && !chatShown ? cardCache.cards(all) : []
                let mark = damon ? c.current.flatMap { c.replyMarks[$0] } : nil
                let page = damon && !chatShown && finding == nil ? replyPage(cards, floor: replyFloor, unread: { replyUnread(mark, $0) }) : nil
                let rows = page.map { rowsFrom(all, cut: $0.cut) } ?? all
                // Load earlier counts from the oldest card that shows: a finished turn keeps its rows together, so the
                // rows can start below the page's cut (`rowsFrom`).
                let more = page.map { p in firstCardSeq(rows).map { replyPage(cards, floor: $0) } ?? p }
                let unread = cards.filter { replyUnread(mark, $0) }
                let read = CardRead(mark: mark, newest: unread.last?.id, cards: cards)
                let hits = finding.map { findRows(rows, query: $0) } ?? []
                let findIndex = Dictionary(hits.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { a, _ in a })
                // Approve button: the answer with the block, or (a folded turn hides it) the next answer on screen. Only
                // with an empty composer (the buttons hide while you type), so a keystroke does not read the log again.
                let approval = !(text.isEmpty && images.isEmpty && files.isEmpty) ? nil : c.approvalOffer.flatMap { o in
                    rows.lazy.compactMap { r -> Int? in
                        guard case .line(let l) = r, l.kind == .assistant, let s = l.seq, s >= o.from else { return nil }
                        return s
                    }.first.map { (offer: o, at: $0) }
                }
                ScrollView {
                    // Pinned section headers: an open step group (StepsView) keeps its header at the top of the screen.
                    LazyVStack(alignment: .leading, spacing: 14) {
                        if c.hasOlder || more?.older == true {
                            Button {
                                if let more { loadEarlierCards(more, proxy) } else {
                                    loadingOlder = true
                                    c.run(waits: false) { defer { loadingOlder = false }; try await c.loadOlder() }
                                }
                            } label: {
                                HStack(spacing: 6) {
                                    if loadingOlder { ProgressView().controlSize(.small) } else { Image(systemName: "arrow.up.circle") }
                                    if damon { Text(String(localized: "replies.loadEarlier", defaultValue: "Load earlier", bundle: uiStrings)) } else { Text("Load earlier messages") }
                                }.font(.footnote).frame(maxWidth: .infinity)
                            }.buttonStyle(.bordered).disabled(loadingOlder)
                        }
                        // DSH desktop's shape: thinking and tool calls fold into one step row; a finished turn folds to
                        // "Completed in …" and its answer until tapped.
                        ForEach(rows) { row in
                            switch row {
                            // A Section with its own header id: no modifier here, or each part of the Section gets it.
                            case .steps(let ls, let live): StepsView(lines: ls, live: live && !c.answering) { keepHeader(proxy, $0) }
                            default: lineRow(row, findIndex, hits.count, approval: approval, read: read)
                            }
                        }
                        // A message on its way to the Mac: shown at once, faded, until the Mac's copy replaces it.
                        ForEach(c.outgoing.filter { $0.session == c.current }) { o in OutgoingView(o: o) }
                        // The streaming reply: the only views that a token redraws.
                        LiveTail(text: c.live, turnStart: turnStart, showsReasoning: !hasLiveSteps(rows)) { keepHeader(proxy, $0) }
                        Color.clear.frame(height: 1).id("end")
                    }.padding(.horizontal, 16).padding(.vertical, 12)
                }
                // tapping the transcript closes the keyboard; simultaneous so links/selection keep working
                .simultaneousGesture(TapGesture().onEnded { focusedField = nil })
                // Main menu by a right swipe from the left edge (the Damon chat's button is gone, Furkan 2026-12-07).
                .simultaneousGesture(menuSwipeGesture)
                .accessibilityAction(named: Text("Main menu")) { if damon { c.path = [] } }
                .defaultScrollAnchor(.bottom)
                .onScrollPhaseChange { old, new, ctx in phaseChanged(old, new, gap: bottomGap(ctx.geometry)) }
                // After layout (not in onChange, where the new row is not laid out yet): every change of the content, the
                // keyboard or the cards over the composer moves the end, and a following chat goes there.
                .onScrollGeometryChange(for: CGFloat.self, of: bottomGap) { _, gap in geometryChanged(gap, proxy) }
                // A settle that never finds its end (a lazy list that keeps growing) gives following back after 3 s.
                .task(id: settling) { await settleForAWhile() }
                .overlay {
                    if c.transcript.isEmpty && !c.outgoing.contains(where: { $0.session == c.current }) {
                        // The chat's messages are on the way: a spinner, not the "new chat" screen.
                        if c.loadingChat || c.state != .connected { ProgressView(c.state == .connected ? "Loading the chat…" : "Connecting to your Mac…") }
                        else if !c.running { emptyState }
                    }
                }
                .overlay(alignment: .bottomTrailing) {
                    if !follow && !c.transcript.isEmpty {
                        Button { follow = true; withAnimation { proxy.scrollTo("end", anchor: .bottom) } } label: {
                            Image(systemName: "arrow.down").font(.footnote.weight(.semibold)).frame(width: 34, height: 34)
                                .background(.regularMaterial, in: Circle()).overlay(Circle().strokeBorder(Color(.separator)))
                        }
                        .buttonStyle(.plain).padding(12).accessibilityLabel("Scroll to bottom")
                    }
                }
                .scrollDismissesKeyboard(.interactively)
                .safeAreaInset(edge: .top, spacing: 0) {
                    VStack(spacing: 0) {
                        if finding != nil { findBar(proxy, hits) }
                        // Up to the newest card, not the chat's newest seq (the Mac's readAll, review 6): a denial line that
                        // becomes a card when the running turn ends with `[quiet]` (botLines) is still New.
                        if damon, !unread.isEmpty, let sid = c.current { unreadBar(sid, count: unread.count, top: cards.last?.seq ?? c.lastSeq ?? 0) }
                    }
                }
                .onChange(of: c.current) { finding = nil; replyFloor = nil; scrollAfterPage = nil }
                // The first view of the Damon chat: its older replies count as read (the Mac's rule).
                .onChange(of: damon && !c.loadingChat && !chatShown ? c.lastSeq : nil, initial: true) { _, top in if let top, let sid = c.current { c.startReplyMarks(sid, top: top) } }
                // An unread card holds the page's cut: it stays on screen after you read it.
                .onChange(of: page?.held == true ? page?.cut : nil, initial: true) { _, cut in if let cut { replyFloor = cut } }
                // Load earlier, Open message above the page: the scroll runs after the body that has the new page's rows
                // (the value changes when a scroll waits, also when the first row stays the same).
                .onChange(of: scrollAfterPage == nil ? nil : rows.first?.id) {
                    guard let s = scrollAfterPage else { return }
                    scrollAfterPage = nil
                    proxy.scrollTo(s.id, anchor: s.anchor)
                    if let f = s.focus { replyFocus = f }
                }
                // composer pinned via safeAreaInset so keyboard/tab switches never leave it floating mid-screen
                .safeAreaInset(edge: .bottom, spacing: 0) {
                    VStack(spacing: 0) {
                        // One bar at a time (most important first); the rest are a tap away in Activity (Furkan, 2026-12-07).
                        firstBar
                        if barCount > 1 { activityLine(barCount) }
                        composer
                    }.background(.background)
                }
                .onChange(of: c.running, initial: true) { turnStart = c.running ? (turnStart ?? .now) : nil }
                .onChange(of: c.current) { openTurns = []; follow = true; settling = true; proxy.scrollTo("end", anchor: .bottom) }
                .task(id: c.jump) { await jump(proxy) }
                .task(id: c.plus.contains("secret-answer") ? c.secretWaiting : nil) { await c.watchSecret() }
                .task(id: marked) { if marked != nil { try? await Task.sleep(for: .seconds(2)); if !Task.isCancelled { withAnimation { marked = nil } } } }
        }
    }

    /// Main menu by a right swipe from the left edge: the action of the button that the Damon chat had.
    private var menuSwipeGesture: some Gesture {
        DragGesture(minimumDistance: 20).onEnded { v in
            if damon, menuSwipe(start: v.startLocation, translation: v.translation) { c.path = [] }
        }
    }
    /// A chat that just opened keeps following until it really sits at its end; a drag's own phases come after.
    private func phaseChanged(_ old: ScrollPhase, _ new: ScrollPhase, gap: CGFloat) {
        if settling { return }
        let f = scrollFollow(from: old, to: new, gap: gap, follow: follow)
        if f != follow { follow = f }
    }
    private func geometryChanged(_ gap: CGFloat, _ proxy: ScrollViewProxy) {
        // After this layout pass, not in it: a scroll in the pass made a long lazy list measure its rows again, the gap changed
        // again and the next scroll ran in the same pass. The main thread never came back and iOS killed the app (0x8BADF00D,
        // 2026-12-15, after a tap on a step row). testFollowingChatStaysResponsive.
        if follow { DispatchQueue.main.async { if follow { proxy.scrollTo("end", anchor: .bottom) } } }
        if settling, !openingFollows(gap: gap) { settling = false }
    }
    private func settleForAWhile() async {
        guard settling else { return }
        try? await Task.sleep(for: .seconds(3))
        if !Task.isCancelled { settling = false }
    }

    /// The chat's actions in one grouped sheet: the top bar keeps a single … button (Furkan, 2026-12-07).
    @ViewBuilder private var chatMenuSheet: some View {
        NavigationStack {
            List {
                if let id = c.current {
                    Section {
                        if damon {
                            // The Mac's Show the chat / Hide the chat (its stored choice is per browser; here per iPhone).
                            Toggle(isOn: $chatShown) { Label("Show the chat", systemImage: "bubble.left.and.text.bubble.right").foregroundStyle(.primary) }
                        }
                        row("Rename", "pencil") { newTitle = c.currentSess?.title ?? ""; renaming = true }
                        row(c.pinned.contains(id) ? "Unpin" : "Pin", "pin") { c.run { try await c.togglePin(id) } }
                        row("Fork", "arrow.triangle.branch") { c.run { try await c.fork(id) } }
                        if let p = c.currentSess?.parent { row("Open parent session", "arrow.turn.left.up") { c.open(p) } }
                        let waiting = c.nextWaiting().count
                        if waiting > 0 { row("Next waiting chat (\(waiting))", "arrow.forward.circle") { c.openNextWaiting() } }
                        // Composer Plus (on the Mac): shown only when the Mac's plugin has the route
                        if let g = c.grants[id], !g.isEmpty { row("\(g.count) tool(s) allowed · Revoke", "checkmark.shield") { c.run { try await c.revokeGrants(id) } } }
                    } header: { if !macSubtitle.isEmpty { Label(macSubtitle, systemImage: "laptopcomputer") } }
                    Section {
                        row("Find in chat", "magnifyingglass") { finding = finding ?? ""; findAt = 0; findFocused = true }
                        if damon, c.plus.contains("assistant-todos") { row(LocalizedStringKey(String(localized: "status.title", defaultValue: "Status", bundle: uiStrings)), "checklist") { showStatus = true } }
                        if c.plus.contains("changes") { row("Changes", "plusminus") { showChanges = true } }
                        if c.plus.contains("ideas") { row("Feature ideas", "lightbulb") { showIdeas = true } }
                        if c.plus.contains("memory-edit") { row("Project memory", "brain") { showMemory = true } }
                        if let off = c.memoryChatOff {
                            Toggle(isOn: Binding(get: { !off }, set: { on in Task { await c.setMemoryChat(!on) } })) { Label("Use project memory", systemImage: "brain.head.profile").foregroundStyle(.primary) }
                                .tint(.green).disabled(c.memoryChatBusy)
                        }
                        if c.plus.contains("memory-suggest"), c.memorySuggestable { row("Suggest for memory", "sparkles") { showSuggest = true } }
                        if c.plus.contains("context") { row("Context", "chart.bar.doc.horizontal") { showContext = true } }
                        if showsBoardRow(plus: c.plus, on: c.boardOn) { row("Task board", "rectangle.split.3x1") { showBoard = true } }
                        if c.plus.contains("handoff"), c.currentSess?.parent == nil { row("Continue in a new chat", "arrow.right.doc.on.clipboard") { showHandoff = true } }
                        if c.plus.contains("side-chat"), c.currentSess?.parent == nil { row("Side chat…", "bubble.left.and.bubble.right") { showSide = true } }
                    }
                    Section {
                        row("Copy session link", "link") { UIPasteboard.general.string = sessionLink(id); UINotificationFeedbackGenerator().notificationOccurred(.success) }
                        if c.transcript.contains(where: { $0.kind == .assistant }) {
                            let md = transcriptMarkdown(c.transcript, title: c.currentSess?.title ?? String(localized: "Conversation"))
                            row("Copy conversation", "doc.on.doc") { UIPasteboard.general.string = md; UINotificationFeedbackGenerator().notificationOccurred(.success) }
                            ShareLink(item: md) { Label("Share conversation", systemImage: "square.and.arrow.up").foregroundStyle(.primary) }
                        }
                    }
                    Section {
                        row(c.archived.contains(id) ? "Unarchive" : "Archive", "archivebox") { let was = c.archived.contains(id); c.run { try await c.toggleArchive(id); if !was { c.path = [] } } }
                        if c.plus.contains("delete-chat"), c.currentSess?.parent == nil { row("Delete…", "trash", role: .destructive) { deleting = true } }
                    }
                }
            }
            .navigationTitle("Chat").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { chatMenu = false } } }
        }
    }
    /// A row of the chat menu: it closes the sheet, then runs the action (a sheet over a sheet would not open). The
    /// title is a LocalizedStringKey, so the row follows the Mac's language like the rest of the screen.
    private func row(_ title: LocalizedStringKey, _ icon: String, role: ButtonRole? = nil, _ action: @escaping () -> Void) -> some View {
        Button(role: role) {
            chatMenu = false
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { action() }
        } label: { Label(title, systemImage: icon).foregroundStyle(role == nil ? Color.primary : Color.red) }
    }

    /// The find bar above the chat: the field, "n / total" (matches, counted in the rows), ↑ ↓ (wrap around) and Done.
    /// `hits`: the open chat's shown rows that hold the text (`findRows`).
    private func findBar(_ proxy: ScrollViewProxy, _ hits: [(id: UUID, count: Int)]) -> some View {
        let total = hits.reduce(0) { $0 + $1.count }
        let at = hits.isEmpty ? 0 : min(findAt, hits.count - 1)
        let go = { (by: Int) in
            guard !hits.isEmpty else { return }
            findAt = (at + by + hits.count) % hits.count
            follow = false
            withAnimation { proxy.scrollTo(hits[findAt].id, anchor: .center) }
        }
        return HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
            TextField("Find in chat", text: Binding(get: { finding ?? "" }, set: { finding = $0; findAt = 0 }))
                .focused($findFocused).submitLabel(.search).autocorrectionDisabled().textInputAutocapitalization(.never)
                .onSubmit { go(1); findFocused = true }
            if !(finding ?? "").trimmingCharacters(in: .whitespaces).isEmpty {
                Text(hits.isEmpty ? String(localized: "No matches") : "\(at + 1) / \(hits.count)").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                    .accessibilityLabel(hits.isEmpty ? Text("No matches") : Text("Message \(at + 1) of \(hits.count), \(total) matches"))
            }
            // 44 × 44 pt tap targets.
            Button { go(-1) } label: { Image(systemName: "chevron.up").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle()) }.disabled(hits.isEmpty).accessibilityLabel("Previous match")
            Button { go(1) } label: { Image(systemName: "chevron.down").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle()) }.disabled(hits.isEmpty).accessibilityLabel("Next match")
            Button { finding = nil; findFocused = false } label: { Text("Done").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle()) }
        }
        .padding(.leading, 12).padding(.trailing, 4).background(.bar)
        .onChange(of: finding) { if let first = hits.first { follow = false; withAnimation { proxy.scrollTo(first.id, anchor: .center) } } }
    }

    /// The Damon chat's rows: only your messages, the replies and errors while Assistant messages only is on.
    private var damonLines: [Line] { linesCache.lines(c.transcript, version: c.transcriptVersion, messagesOnly: messagesOnly, chatShown: !damon || chatShown) }
    private var messagesOnly: Bool { c.assistantMessagesOnly && c.current != nil && c.current == c.botId }

    /// Damon reply cards: "N unread" and Mark all as read (the Mac's feed header), above the chat while a card is New.
    private func unreadBar(_ sid: String, count: Int, top: Int) -> some View {
        HStack(spacing: 8) {
            Text(String(localized: "replies.unread", defaultValue: "\(count) unread", bundle: uiStrings)).font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
            Spacer()
            Button { c.readAllReplies(sid, top: top) } label: { Text(String(localized: "replies.readAll", defaultValue: "Mark all as read", bundle: uiStrings)).font(.footnote.weight(.medium)) }
                .buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.small)
        }
        .padding(.horizontal, 16).padding(.vertical, 6).background(.bar)
    }

    /// Load earlier in the Damon chat: 8 older replies of the loaded chat, else dsh's next history page and then 8 of its
    /// replies. The first row on screen keeps its place; with VoiceOver, the last tap moves the focus to the newest card
    /// that it added (the Mac's keyboard rule).
    private func loadEarlierCards(_ page: ReplyPage, _ proxy: ScrollViewProxy) {
        follow = false
        let done = { (floor: Int?) in
            // The row that was first on screen, found again by its seq (a dsh page makes every row again, with new ids).
            let rows = chatRows(damonLines, open: openTurns, running: c.running), cards = replyCards(rows)
            // The last tap: nothing older after the new page, counted from its oldest card that shows (as the button does).
            let after = floor.flatMap { firstCardSeq(rowsFrom(rows, cut: $0)) } ?? floor
            let focus = UIAccessibility.isVoiceOverRunning && !c.hasOlder && !replyPage(cards, floor: after).older
                ? cards.last(where: { $0.seq < page.cut }).flatMap { card in damonLines.last { $0.seq == card.seq && isCardLine($0) }?.id } : nil
            // The row may not be in the list yet (a lower floor adds older rows; a dsh page makes the rows again), so the
            // scroll waits for the next body (`scrollAfterPage`).
            scrollAfterPage = rowsFrom(rows, cut: page.cut).first.map { ($0.id, .top, focus) }
            replyFloor = floor
        }
        if page.older { done(page.next); return }
        loadingOlder = true
        c.run(waits: false) {
            defer { loadingOlder = false }
            try await c.loadOlder()
            done(replyPage(replyCards(chatRows(damonLines, open: openTurns, running: c.running)), floor: page.cut).next)
        }
    }

    /// A tap on a Damon card (or one of its buttons) reads it.
    private func readCard(_ id: ReplyCardID?, _ read: CardRead?) {
        guard let id, let read, let sid = c.current, replyUnread(read.mark, id) else { return }
        c.readReplies(sid, [id.id], cards: read.cards)
    }

    /// A message row or a turn summary row, with its scroll id and its tint (Open message, Find in chat).
    @ViewBuilder private func lineRow(_ row: ChatRow, _ findIndex: [UUID: Int], _ hitCount: Int, approval: (offer: ApprovalOffer, at: Int)? = nil, read: CardRead? = nil) -> some View {
        Group {
            switch row {
            case .line(let l):
                // Damon reply cards (Composer Plus `assistantReplyCards`): in the Damon chat each topic of a reply (the parts
                // between `---` lines, `replySections`) and each failed turn is a card with its buttons, in time order (the
                // newest at the bottom, where the chat opens and follows). A New card has a blue edge and the New label; the
                // newest New card has a shadow; a tap on it or on one of its buttons reads it.
                // A text that a stop cut is a plain row with its Stopped mark, as dsh's chat draws it (no card: 2026-11-27).
                if damon, !chatShown, l.kind == .assistant, !l.interrupted {
                    let parts = replySections(l.text)
                    let ids = isCardLine(l) ? l.seq.map { replyCardIDs(seq: $0, parts: parts.count) } : nil // a `[quiet]` reply is never New
                    VStack(alignment: .leading, spacing: 14) {
                        ForEach(Array(parts.enumerated()), id: \.offset) { i, part in
                            replyCard(ids?[i], read) { new in lineContent(l, approval: approval, part: part, last: i == parts.count - 1, unread: new) }
                        }
                    }
                } else if damon, !chatShown, l.kind == .error {
                    replyCard(l.seq.map { ReplyCardID(seq: $0, id: "\($0)") }, read) { new in lineContent(l, approval: approval, part: "", unread: new) }
                }
                else { lineContent(l, approval: approval) }
            case .turn(let l, let foldable):
                TurnRow(line: l, foldable: foldable, open: openTurns.contains(l.id)) {
                    withAnimation(.snappy) { if openTurns.contains(l.id) { openTurns.remove(l.id) } else { openTurns.insert(l.id) } }
                }
            case .steps: EmptyView()
            }
        }
        .id(row.id)
        .accessibilityFocused($replyFocus, equals: row.id)
        // Open message: the message that the link names blinks for 2 s. Find in chat: hits are tinted, the current one more.
        .background(row.id == marked ? Color.accentColor.opacity(0.18) : findIndex[row.id].map { Color.yellow.opacity($0 == min(findAt, hitCount - 1) ? 0.45 : 0.18) } ?? .clear,
                    in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    /// A Damon reply card (`content` gets whether it is New). A New card has the Mac's blue left edge and VoiceOver's
    /// Mark as read action; the newest New card has a shadow. A tap on the card or on one of its buttons reads it.
    private func replyCard(_ id: ReplyCardID?, _ read: CardRead?, @ViewBuilder _ content: (Bool) -> some View) -> some View {
        let unread = id.map { replyUnread(read?.mark, $0) } ?? false, newest = unread && id?.id == read?.newest
        let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)
        return VStack(alignment: .leading, spacing: 10) { content(unread) }
            .padding(14).padding(.leading, 2).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.secondarySystemBackground), in: shape)
            .overlay(alignment: .leading) { if unread { Rectangle().fill(Color.accentColor).frame(width: 4) } }
            .clipShape(shape)
            .overlay(shape.strokeBorder(Color(.separator), lineWidth: 0.5))
            .shadow(color: .black.opacity(newest ? 0.14 : 0), radius: 12, y: 6)
            .simultaneousGesture(TapGesture().onEnded { readCard(id, read) })
            .accessibilityActions { if unread { Button(String(localized: "replies.markRead", defaultValue: "Mark as read", bundle: uiStrings)) { readCard(id, read) } } }
    }

    /// A message row with the buttons under it. `part`: a Damon reply card shows this topic of the reply (`last`: the
    /// reply's last topic, which holds its option list); the Approve buttons go under the topic with the `onay` block.
    @ViewBuilder private func lineContent(_ l: Line, approval: (offer: ApprovalOffer, at: Int)?, part: String? = nil, last: Bool = true, unread: Bool = false) -> some View {
        let onay = approval.flatMap { o in o.offer.from == l.seq && o.at == l.seq ? Set(o.offer.sentences) : nil } ?? []
        let options = last && l.kind == .assistant && c.optionOffer.map { $0.seq == l.seq } == true && text.isEmpty && images.isEmpty && files.isEmpty
        // A cut text's own Stopped mark only where botLines dropped the turn row (that row says Stopped elsewhere: review 2).
        LineView(line: l, onEdit: { put($0, focus: true) }, onQuote: { put(quoteDraft(text, $0), focus: true) }, onRollback: canRollBack(l) ? { rollingBack = l } : nil,
                 onayButtons: onay, card: part != nil, part: part, unread: unread, optionButtons: options, stopped: l.interrupted && messagesOnly)
        // Option buttons (Composer Plus): under the answer that ends with an option list.
        if options, let o = c.optionOffer { OptionButtons(offer: o) }
        // Approve button (Composer Plus): under the answer with the newest `onay` block (in a split reply, its topic).
        if let o = approval, l.kind == .assistant, l.seq == o.at, part.map({ p in onay.isEmpty ? last : !onay.isDisjoint(with: onayBlocks(p)) }) ?? true { ApproveButtons(offer: o.offer) }
    }

    /// A step group closed while you read: its header stays on screen (the steps under it are gone, so the chat could
    /// move it away). A chat that follows its end goes to the end instead.
    private func keepHeader(_ proxy: ScrollViewProxy, _ id: AnyHashable) {
        guard !follow else { return }
        DispatchQueue.main.async { withAnimation(.snappy) { proxy.scrollTo(id, anchor: nil) } }
    }

    /// Open message: wait for the chat's rows (a chat that just opened loads first), load earlier pages until the message
    /// is in them, then scroll to the nearest shown row at or before it. At most about 10 s.
    private func jump(_ proxy: ScrollViewProxy) async {
        guard let j = c.jump else { return }
        for _ in 0..<50 {
            if c.current == j.sessionId, !c.transcript.isEmpty {
                guard let first = c.transcript.compactMap(\.seq).first, first > j.seq, c.hasOlder else { break }
                try? await c.loadOlder()
            }
            try? await Task.sleep(for: .milliseconds(200))
            if Task.isCancelled { return }
        }
        let target = c.current == j.sessionId ? jumpTarget(chatRows(c.transcript, open: openTurns, running: c.running), seq: j.seq) : nil
        if c.jump == j { c.jump = nil }
        guard let target else { c.error = String(localized: "This message is not in the chat any more."); return }
        follow = false
        marked = target
        // Load earlier: when the target row is above the page, the page starts at the first card at or after it (its rows
        // go back to the card before), and the scroll waits until those rows are in the list (`scrollAfterPage`).
        if damon, finding == nil, let s = c.transcript.first(where: { $0.id == target })?.seq {
            let cards = cardCache.cards(chatRows(damonLines, open: openTurns, running: c.running)), mark = c.current.flatMap { c.replyMarks[$0] }
            let cut = replyPage(cards, floor: replyFloor, unread: { replyUnread(mark, $0) }).cut
            if let need = cards.first(where: { $0.seq >= s })?.seq, need < cut { scrollAfterPage = (target, .center, nil); replyFloor = need; return }
        }
        withAnimation { proxy.scrollTo(target, anchor: .center) }
    }

    /// Secret input (Composer Plus): the agent waits for a secret; Enter opens the sheet with a secure field.
    func secretBar(_ a: Client.SecretAsk) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "lock.fill").font(.caption).foregroundStyle(.secondary)
            Text("Secret: \(a.label)").font(.footnote).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
            Button { enteringSecret = a } label: { Text("Enter").font(.footnote.weight(.medium)) }
                .buttonStyle(.borderedProminent).controlSize(.small)
        }
        .padding(.leading, 14).padding(.trailing, 6).padding(.vertical, 4)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
        .sheet(item: $enteringSecret) { SecretSheet(ask: $0) }
    }

    /// Side chat (Composer Plus): in a side chat, Bring back puts its questions and answers into the chat's composer.
    func sideBar(_ id: String, parent: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "bubble.left.and.bubble.right").font(.caption).foregroundStyle(.secondary)
            Text("Side chat: read-only").font(.footnote).foregroundStyle(.secondary).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
            Button { Task { await c.bringBack(id) } } label: { Text("Bring back").font(.footnote.weight(.medium)) }
                .buttonStyle(.borderedProminent).controlSize(.small).disabled(c.sideBusy || c.running)
            Button { c.open(parent) } label: { Text("Back to the chat").font(.footnote) }
                .buttonStyle(.bordered).controlSize(.small)
        }
        .padding(.leading, 14).padding(.trailing, 6).padding(.vertical, 4)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
    }

    /// Redo (Composer Plus turn rollback): after a rollback, while nothing came after it and the chat is idle.
    func redoBar(_ m: Int) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "arrow.uturn.backward").font(.caption).foregroundStyle(.secondary)
            Text("Turn rolled back.").font(.footnote).foregroundStyle(.secondary).frame(maxWidth: .infinity, alignment: .leading)
            Button { redoMarker = m } label: { Label("Redo", systemImage: "arrow.uturn.forward").font(.footnote.weight(.medium)) }
                .buttonStyle(.bordered).controlSize(.small).disabled(c.redoing)
            Button { c.redoOffer = nil } label: { Image(systemName: "xmark").font(.caption).frame(width: 28, height: 28).contentShape(Rectangle()) }
                .buttonStyle(.plain).foregroundStyle(.secondary).accessibilityLabel("Hide")
        }
        .padding(.leading, 14).padding(.trailing, 6).padding(.vertical, 4)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
    }

    @ViewBuilder var emptyState: some View {
        if c.showsAssistantWelcome { assistantWelcome } else { chatStarters }
    }

    /// The first open of the assistant chat: what it does, and example requests that fill the composer (not send).
    var assistantWelcome: some View {
        VStack(spacing: 8) {
            Group {
                Image(systemName: "sparkles").font(.largeTitle).foregroundStyle(.secondary)
                Text("Your personal assistant").font(.headline)
                Text("One lasting chat for small tasks. Write to it as you write to a person. A longer task runs in the background, so you can write the next message at once.")
                    .font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                Text("Before it sends a message to a chat, or starts, stops or archives one, it asks you.")
                    .font(.caption).foregroundStyle(.tertiary).multilineTextAlignment(.center)
            }.allowsHitTesting(false)
            VStack(spacing: 6) {
                ForEach([String(localized: "Remind me to drink water in 2 minutes"), String(localized: "Find flights to Rome for next week"), String(localized: "Which chats wait for me?")], id: \.self) { s in
                    Button { put(s, focus: true) } label: { Text(s).font(.footnote) }
                        .buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.small)
                }
            }.padding(.top, 8)
        }.padding(.horizontal, 24).padding(.vertical)
    }

    var chatStarters: some View {
        VStack(spacing: 8) {
            Group {
                Image(systemName: "sparkles").font(.largeTitle).foregroundStyle(.secondary)
                Text(c.shownModel ?? String(localized: "Model")).font(.headline)
                if let cwd = c.currentSess?.cwd, !cwd.isEmpty { Text(cwd).font(.caption).foregroundStyle(.secondary).lineLimit(1).truncationMode(.head) }
                Text("Type / for commands").font(.caption).foregroundStyle(.tertiary)
            }.allowsHitTesting(false)
            // starter prompts fill the composer (not send) so they can be edited first
            VStack(spacing: 6) {
                ForEach([String(localized: "Explain this project"), String(localized: "Find and fix a bug"), String(localized: "Write tests for recent changes")], id: \.self) { s in
                    Button { put(s, focus: true) } label: { Text(s).font(.footnote) }
                        .buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.small)
                }
            }.padding(.top, 8)
        }.padding()
    }

    /// Model · context % · token usage, like the desktop status bar.
    private var hasSecret: Bool { if let a = c.secretAsk { return a.sessionId == c.current }; return false }
    /// How many bars wait above the composer (secret, queue, goal, to-dos, redo, side chat, suggestions).
    private var barCount: Int {
        (hasSecret ? 1 : 0) + (!c.queued.isEmpty ? 1 : 0) + (c.goal != nil ? 1 : 0)
            + (c.shownTodos.contains { $0.status != "completed" } ? 1 : 0) + (c.redoSeq != nil && c.plus.contains("rollback") ? 1 : 0)
            + (c.sideParent != nil && c.current != nil ? 1 : 0) + (suggestions.isEmpty ? 0 : 1)
    }
    /// The most important bar: an open secret first (the turn waits for it), then queue, goal, to-dos, redo, side chat, suggestions.
    @ViewBuilder private var firstBar: some View {
        if hasSecret, let a = c.secretAsk { secretBar(a) }
        else if !c.queued.isEmpty { queueDock }
        else if let g = c.goal { goalCard(g) }
        else if c.shownTodos.contains(where: { $0.status != "completed" }) { todoCard }
        else if let m = c.redoSeq, c.plus.contains("rollback") { redoBar(m) }
        else if let p = c.sideParent, let id = c.current { sideBar(id, parent: p) }
        else if !suggestions.isEmpty { suggestionList }
    }
    private func activityLine(_ n: Int) -> some View {
        Button { activity = true } label: {
            HStack(spacing: 6) {
                Image(systemName: "chevron.up").font(.caption2)
                Text("Activity (\(n))")
                Spacer(minLength: 0)
            }
            .font(.caption).foregroundStyle(.secondary)
            .padding(.horizontal, 14).padding(.vertical, 4)
            .contentShape(Rectangle())
        }.buttonStyle(.plain)
    }
    @ViewBuilder private var activitySheet: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 8) {
                    if hasSecret, let a = c.secretAsk { secretBar(a) }
                    if !c.queued.isEmpty { queueDock }
                    if let g = c.goal { goalCard(g) }
                    if c.shownTodos.contains(where: { $0.status != "completed" }) { todoCard }
                    if let m = c.redoSeq, c.plus.contains("rollback") { redoBar(m) }
                    if let p = c.sideParent, let id = c.current { sideBar(id, parent: p) }
                    if !suggestions.isEmpty { suggestionList }
                }.padding(.vertical, 8)
            }
            .navigationTitle("Activity").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { activity = false } } }
        }
        .presentationDetents([.medium, .large])
    }
    var suggestions: [Cmd] {
        guard text.hasPrefix("/"), !text.contains(" ") else { return [] }
        let q = text.dropFirst().lowercased()
        return c.commands.filter { q.isEmpty || $0.name.lowercased().hasPrefix(q) }
    }

    var suggestionList: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ForEach(suggestions) { cmd in
                    Button { put("/\(cmd.name) ") } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("/\(cmd.name)").font(.callout.monospaced()) + Text(cmd.hint.map { "  \($0)" } ?? "").font(.caption).foregroundColor(.secondary)
                            if !cmd.desc.isEmpty { Text(cmd.desc).font(.caption).foregroundStyle(.secondary).lineLimit(2) }
                        }.frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal).padding(.vertical, 6).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                    Divider()
                }
            }
        }.frame(maxHeight: 220).background(.bar)
    }

    var canSend: Bool { !c.branching && (!text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !images.isEmpty || !files.isEmpty) }

    /// Desktop goal bar: objective + phase/rounds, actions in a menu.
    func goalCard(_ g: Goal) -> some View {
        HStack(spacing: 8) {
            Image(systemName: g.paused ? "pause.circle" : "target").font(.caption).foregroundStyle(g.blocked != nil ? Color.orange : Color.accentColor)
            VStack(alignment: .leading, spacing: 1) {
                Text(g.objective).font(.footnote).lineLimit(1)
                Text(g.blocked ?? g.summary).font(.caption2).foregroundStyle(g.blocked != nil ? Color.orange : Color.secondary).lineLimit(1)
            }.frame(maxWidth: .infinity, alignment: .leading)
            Menu {
                Button { editGoal() } label: { Label("Edit objective", systemImage: "pencil") }
                if g.paused { Button { goal("resume") } label: { Label("Resume", systemImage: "play") } }
                else { Button { goal("pause") } label: { Label("Pause", systemImage: "pause") } }
                Button { goal("complete") } label: { Label("Complete", systemImage: "checkmark") }
                Button(role: .destructive) { confirmClearGoal = true } label: { Label("Clear", systemImage: "xmark") }
            } label: { Image(systemName: "ellipsis").frame(width: 32, height: 32).contentShape(Rectangle()) }
            .accessibilityLabel("Goal actions")
        }
        .confirmationDialog("Clear this goal?", isPresented: $confirmClearGoal, titleVisibility: .visible) {
            Button("Clear goal", role: .destructive) { goal("clear") }
        } message: { Text("The agent stops working toward it. This can't be undone.") }
        .padding(.leading, 14).padding(.trailing, 6).padding(.vertical, 4)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
        .accessibilityElement(children: .contain).accessibilityLabel(Text("Goal: \(g.objective)"))
    }

    func goal(_ verb: String) { c.run { try await c.goalAction(verb) } }
    func editGoal() { goalText = c.goal?.objective ?? ""; goalEditing = true }

    /// Desktop todo list: collapsed to "done/total · current task", tap to expand.
    var todoCard: some View {
        let todos = c.shownTodos
        let done = todos.filter { $0.status == "completed" }.count
        let current = todos.first { $0.status == "in_progress" } ?? todos.first { $0.status != "completed" }
        return VStack(alignment: .leading, spacing: 6) {
            Button { withAnimation(.snappy) { showTodos.toggle() } } label: {
                HStack(spacing: 8) {
                    Image(systemName: "checklist").font(.caption).foregroundStyle(.secondary)
                    Text("\(done)/\(todos.count)").font(.footnote.monospacedDigit().weight(.semibold))
                    Text(current?.content ?? "").font(.footnote).foregroundStyle(.secondary).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.up").font(.caption2.weight(.semibold)).foregroundStyle(.tertiary).rotationEffect(.degrees(showTodos ? 180 : 0))
                }.contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Tasks \(done) of \(todos.count) done"))
            if showTodos {
                ScrollView {
                    VStack(alignment: .leading, spacing: 6) {
                        ForEach(Array(todos.enumerated()), id: \.offset) { _, t in
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Image(systemName: t.status == "completed" ? "checkmark.circle.fill" : t.status == "in_progress" ? "circle.dotted" : "circle")
                                    .font(.caption).foregroundStyle(t.status == "completed" ? Color.green : t.status == "in_progress" ? Color.accentColor : Color.secondary)
                                Text(t.content).font(.footnote).strikethrough(t.status == "completed")
                                    .foregroundStyle(t.status == "completed" ? .secondary : .primary).frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                }.frame(maxHeight: 180)
            }
        }
        .padding(.horizontal, 14).padding(.vertical, 8)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
    }

    /// Desktop QueueDock: messages typed while a turn runs wait here; send now (steer), edit or remove them.
    var queueDock: some View {
        VStack(spacing: 0) {
            ForEach(Array(c.queued.enumerated()), id: \.offset) { _, item in
                let id = item["id"] as? String ?? ""
                let steering = c.inbox["next-step"]?.contains { $0["id"] as? String == id } == true
                // Queue reorder (Composer Plus): only the next-turn rows move, and only past text-only rows.
                let at = (c.inbox["next-turn"] ?? []).firstIndex { $0["id"] as? String == id }
                HStack(spacing: 8) {
                    Image(systemName: steering ? "arrow.turn.down.right" : "clock").font(.caption).foregroundStyle(.secondary)
                    Text(contentText(item["content"])).font(.footnote).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading)
                    // Queue edit: while a message is edited or saved, the queue does not move and that message is not sent or removed.
                    let edited = c.editingQueued?.id == id, editOn = c.editingQueued != nil
                    Menu {
                        if !steering { Button { c.run { try await c.updateQueue(id, ["kind": "steer"]) } } label: { Label("Send now", systemImage: "arrow.up") }.disabled(edited) }
                        if let at, c.canMoveQueued(from: at, to: at - 1) { Button { c.run { try await c.moveQueued(from: at, to: at - 1) } } label: { Label("Move up", systemImage: "arrow.up.to.line") }.disabled(c.movingQueue || editOn) }
                        if let at, c.canMoveQueued(from: at, to: at + 1) { Button { c.run { try await c.moveQueued(from: at, to: at + 1) } } label: { Label("Move down", systemImage: "arrow.down.to.line") }.disabled(c.movingQueue || editOn) }
                        // A message with images or files: only when the Mac can keep them (else a save would drop them).
                        if c.queueEditable(item) { Button { if c.beginQueueEdit(item) { editing = item } } label: { Label("Edit", systemImage: "pencil") }.disabled(c.movingQueue || editOn) }
                        Button(role: .destructive) { c.run { try await c.updateQueue(id, ["kind": "remove"]) } } label: { Label("Remove", systemImage: "trash") }.disabled(edited)
                    } label: { Image(systemName: "ellipsis").frame(width: 32, height: 32).contentShape(Rectangle()) }
                    .accessibilityLabel("Queued message actions")
                }
                .padding(.horizontal, 14).padding(.vertical, 4)
            }
        }
        .padding(.vertical, 4)
        .background(Color(.secondarySystemBackground).opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 10).padding(.top, 6)
        .accessibilityElement(children: .contain).accessibilityLabel("Queued messages")
    }

    /// Codex-style card: text on top, attach · model chip · send/stop on one row below.
    var composer: some View {
        VStack(alignment: .leading, spacing: 10) {
            if !images.isEmpty || !files.isEmpty {
                ScrollView(.horizontal) { HStack { ForEach(images.indices, id: \.self) { i in
                    Image(uiImage: UIImage(data: images[i]) ?? UIImage()).resizable().scaledToFill().frame(width: 52, height: 52).clipShape(RoundedRectangle(cornerRadius: 8))
                        .contentShape(Rectangle()).onTapGesture { preview = UIImage(data: images[i]) }
                        .accessibilityAddTraits(.isButton).accessibilityLabel("Preview image")
                        .overlay(alignment: .topTrailing) { Button { images.remove(at: i) } label: { Image(systemName: "xmark.circle.fill") }.accessibilityLabel("Remove image") }
                }
                    ForEach(files) { f in
                        HStack(spacing: 6) {
                            Image(systemName: "doc").foregroundStyle(.secondary)
                            Text(f.name).font(.footnote).lineLimit(1).frame(maxWidth: 140)
                            Button { files.removeAll { $0.id == f.id } } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) }
                                .buttonStyle(.plain).accessibilityLabel("Remove \(f.name)")
                        }
                        .padding(.horizontal, 10).frame(height: 52).background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 8))
                    }
                } }
                .fullScreenCover(isPresented: Binding(get: { preview != nil }, set: { if !$0 { preview = nil } })) {
                    if let preview { ImageViewer(img: preview) { self.preview = nil } }
                }
            }
            // Next message prediction (Composer Plus): the guess for this chat, over an empty composer; a tap puts it in.
            // Not while Improve prompt runs: the guess must not look like the improved text.
            if let p = c.prediction, text.isEmpty, images.isEmpty, files.isEmpty, !c.running, c.optionOffer == nil, improving == nil {
                Button { put(p.text, focus: true); c.prediction = nil } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "sparkles").font(.caption).foregroundStyle(.secondary)
                        Text(verbatim: p.text).font(.subheadline).foregroundStyle(.secondary).lineLimit(2).multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                        Text("Tap to use").font(.caption2).foregroundStyle(.tertiary)
                    }
                    .padding(.horizontal, 6).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text("Suggested next message: \(p.text)"))
                .accessibilityHint(Text("Puts it in the message field"))
            }
            // Complete while typing (Composer Plus): how the message may go on; a tap adds it at the end.
            if let g = guess, let rest = completionRest(typed: text, asked: g.asked, completion: g.completion) {
                Button { put(text + rest, focus: true); guess = nil } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "text.cursor").font(.caption).foregroundStyle(.secondary)
                        (Text(verbatim: "…") + Text(verbatim: rest.trimmingCharacters(in: .whitespaces))).font(.subheadline).foregroundStyle(.secondary).lineLimit(2).multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                        Text("Tap to add").font(.caption2).foregroundStyle(.tertiary)
                    }
                    .padding(.horizontal, 6).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text("Suggested completion: \(rest)"))
                .accessibilityHint(Text("Adds it to the message"))
            }
            // while a turn runs, sending queues the next turn like desktop's default busy-Enter; the queue dock's "Send now" steers
            // While the Mac makes the branch, the field takes no text (the sent message is on its way).
            TextField(c.branching ? "Creating branch…" : c.newBranch ? "First message on a new branch…" : c.running ? "Queue a message…" : damon ? "Ask Damon" : "Ask DeepSeek", text: $text, axis: .vertical).lineLimit(1...6).focused($focusedField, equals: field).padding(.horizontal, 4).padding(.vertical, 8).disabled(c.branching)
                // A new field after each text that the app writes (`put`): the field shows that text, not the old one.
                .id(field)
            HStack(spacing: 10) {
                Menu {
                    if UIImagePickerController.isSourceTypeAvailable(.camera) {
                        Button { shooting = true } label: { Label("Camera", systemImage: "camera") }
                    }
                    Button { showPhotos = true } label: { Label("Photos", systemImage: "photo") }
                    Button { importing = true } label: { Label("Files", systemImage: "doc") }
                    if UIPasteboard.general.hasImages {
                        Button { images += (UIPasteboard.general.images ?? []).prefix(4).compactMap { $0.jpegData(compressionQuality: 0.9).flatMap(jpeg) } } label: { Label("Paste image", systemImage: "doc.on.clipboard") }
                    }
                    // Branch per chat: the next message starts a new chat on a new branch (the Mac names it from the text).
                    // Shown for every top-level chat of a Mac that has the route; off (with the reason) where the Mac
                    // cannot make a branch: not a git repository, no commit yet, a worktree folder, or not read yet.
                    if c.plus.contains("worktrees"), c.currentSess?.parent == nil {
                        let why = c.branchUnavailable
                        Toggle(isOn: $c.newBranch) {
                            Label("New branch", systemImage: "arrow.triangle.branch")
                            if let why { Text(why) }
                        }
                        .disabled(why != nil && !c.newBranch)
                    }
                } label: {
                    Image(systemName: "plus").font(.body.weight(.medium)).frame(width: 32, height: 32).background(Color(.tertiarySystemFill), in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Attach")
                .fullScreenCover(isPresented: $shooting) {
                    CameraPicker { d in if let j = jpeg(d) { images.append(j) } }.ignoresSafeArea()
                }
                .photosPicker(isPresented: $showPhotos, selection: $picks, maxSelectionCount: 4, matching: .images)
                .fileImporter(isPresented: $importing, allowedContentTypes: [.item], allowsMultipleSelection: true) { res in
                    c.run(waits: false) { // a file on this iPhone: no Mac
                        for url in try res.get() { files.append(try Attachment.load(url)) }
                    }
                }
                controlsChip
                Spacer(minLength: 0)
                if c.running && canSend { roundButton("arrow.up", action: send).accessibilityLabel("Queue") }
                if c.running { roundButton("stop.fill") { c.run { try await c.stop() } }.accessibilityLabel("Stop") }
                // One-click Continue (Composer Plus): after a stopped, failed or cut-off turn, an empty composer resumes it
                else if showContinue { roundButton("play.fill") { c.run { try await c.continueTurn() } }.accessibilityLabel("Continue") }
                else { roundButton("arrow.up", action: send).disabled(!canSend).accessibilityLabel("Send") }
            }
        }
        .padding(10)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(Color(.separator).opacity(0.6)))
        .padding(.horizontal, 10).padding(.vertical, 6)
        .onChange(of: picks) { _, items in
            Task {
                for it in items { if let d = try? await it.loadTransferable(type: Data.self), let j = jpeg(d) { images.append(j) } }
                picks = []
            }
        }
        .sheet(isPresented: $controls) {
            NavigationStack {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 10) { ModelMenu(); PermMenu(); PresetMenu(); planButton; Spacer(minLength: 0); improveButton }
                    // The context warning lives here now (the line under the composer is gone, Furkan 2026-12-07).
                    if contextIsHot {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Context is almost full. Compacting summarizes older turns so the session can continue.").font(.footnote).foregroundStyle(.orange).fixedSize(horizontal: false, vertical: true)
                            if c.commands.contains(where: { $0.name == "compact" }) && !c.running {
                                Button { controls = false; c.run { try await c.execute("/compact") } } label: { Label("Compact context", systemImage: "arrow.down.right.and.arrow.up.left") }
                                    .buttonStyle(.bordered).controlSize(.small)
                            }
                        }
                    }
                    Spacer(minLength: 0)
                }
                .padding(16)
                .navigationTitle("Model and tools").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { controls = false } } }
            }
            .presentationDetents([.height(contextIsHot ? 300 : 180)])
        }
        .sheet(isPresented: $activity) { activitySheet }
    }

    private var showContinue: Bool {
        c.plus.contains("continue") && c.continueSeq != nil && !canSend && !c.branching && c.currentSess?.parent == nil
    }
    /// How full the context is (live usage, else the session list's figure) and whether it is nearly full.
    private var contextShareNow: Double? { contextShare(c.usage, window: c.contextWindow) ?? c.currentSess?.context }
    private var contextIsHot: Bool { contextHot(contextShareNow) }

    /// The composer's secondary controls in one chip: model, permissions, preset, plan and Improve prompt.
    @ViewBuilder private var controlsChip: some View {
        let plan = planOn(c.currentSess?.plan) || text.range(of: #"^/plan(?=$|\s)"#, options: .regularExpression) != nil
        Button { controls = true } label: {
            HStack(spacing: 4) {
                if let m = shortModel(c.shownModel) { Text(verbatim: m) } else { Text("Model") }
                if plan { Circle().fill(Color.accentColor).frame(width: 5, height: 5) }
                if contextIsHot { Circle().fill(Color.orange).frame(width: 5, height: 5) }
            }.lineLimit(1)
            .font(.footnote.weight(.medium)).foregroundStyle(plan ? Color.accentColor : Color.secondary)
            .padding(.horizontal, 10).frame(height: 32).frame(maxWidth: 150)
            .background(plan ? Color.accentColor.opacity(0.15) : Color(.tertiarySystemFill), in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text("Model and tools"))
    }
    /// Plan mode (Composer Plus plan toggle): in plan mode, tap leaves it; else it adds or drops a leading `/plan`.
    @ViewBuilder private var planButton: some View {
        let on = planOn(c.currentSess?.plan), drafted = text.range(of: #"^/plan(?=$|\s)"#, options: .regularExpression) != nil
        Button {
            if on { c.run { try await c.leavePlan() } } else { put(planToggled(text)) }
            UISelectionFeedbackGenerator().selectionChanged()
        } label: {
            Image(systemName: "list.bullet.clipboard").font(.footnote.weight(.medium))
                .foregroundStyle(on || drafted ? Color.accentColor : Color.secondary)
                .frame(width: 32, height: 32).background(on || drafted ? Color.accentColor.opacity(0.15) : Color(.tertiarySystemFill), in: Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(on ? "Leave plan mode" : drafted ? "Remove /plan" : "Plan first")
    }
    /// Improve prompt (Composer Plus): the wand rewrites the draft on the Mac; the answer replaces the draft only while the
    /// draft is still the text that was sent (typing meanwhile keeps the new text). Then the button undoes it. A tap while it
    /// runs cancels it. Nothing is sent.
    @ViewBuilder private var improveButton: some View {
        if c.plus.contains("improve"), c.currentSess?.parent == nil {
            let undo = improved.map { $0.after == text } ?? false
            Button {
                if let t = improving { t.task.cancel(); improving = nil; return }
                if undo, let u = improved { put(u.before); improved = nil; return }
                let draft = text, id = UUID()
                // Only this ask clears the handle: an older, cancelled one that ends later must not hide a newer one.
                improving = (id, Task { @MainActor in
                    defer { if improving?.id == id { improving = nil } }
                    do {
                        guard let better = try await c.improve(draft), !Task.isCancelled else { return }
                        guard text == draft else { c.error = String(localized: "The message changed while it was improved, so it was not replaced."); return }
                        guard better != draft else { return }
                        put(better); improved = (draft, better)
                        UINotificationFeedbackGenerator().notificationOccurred(.success)
                    } catch is CancellationError {} catch { if !Task.isCancelled { c.error = userText(error) } }
                })
            } label: {
                Group {
                    if improving != nil { ProgressView().controlSize(.small) }
                    else { Image(systemName: undo ? "arrow.uturn.backward" : "wand.and.stars").font(.footnote.weight(.medium)) }
                }
                .foregroundStyle(Color.secondary)
                .frame(width: 32, height: 32).background(Color(.tertiarySystemFill), in: Circle())
            }
            .buttonStyle(.plain)
            .disabled(improving == nil && !undo && !improvable(text))
            .opacity(improving == nil && !undo && !improvable(text) ? 0.4 : 1)
            .accessibilityLabel(improving != nil ? "Cancel improving" : undo ? "Undo improvement" : "Improve prompt")
        }
    }
    /// ↶ on your own messages (Composer Plus turn rollback): only in a top-level chat, not while a rollback runs.
    private func canRollBack(_ l: Line) -> Bool { l.kind == .user && l.seq != nil && c.rollbackOn && c.currentSess?.parent == nil }

    func roundButton(_ icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 14, weight: .bold)).foregroundStyle(Color(.systemBackground))
                .frame(width: 32, height: 32).background(Color.primary, in: Circle())
        }
        .buttonStyle(.plain).opacity(canSend || c.running || (icon == "play.fill") ? 1 : 0.3)
    }

    /// Every text that the app writes into the message field (an improvement and its Undo, a prediction, a completion, a
    /// starter, a sheet's text, a send) goes through here. A new field (`.id(field)`) shows it: while the field has the focus, iOS can keep the old text on screen (pending autocorrection or input method text)
    /// although `text` changed, and Send then sends the text that was not shown. The new field takes the focus of the old one.
    private func put(_ t: String, focus: Bool = false) {
        let keep = focused || focus
        text = t; field += 1
        if keep { focusedField = field }
    }

    func send() {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines), imgs = images, fs = files
        put(""); images = []; files = []
        follow = true // your message and its answer show at the end
        let name = t.hasPrefix("/") ? String(t.dropFirst().prefix { !$0.isWhitespace }) : ""
        // a failed send (link down, Mac asleep) puts the draft back instead of losing it
        let restore = { if text.isEmpty && images.isEmpty && files.isEmpty { put(t); images = imgs; files = fs } }
        // New branch + `/plan <message>`: the branch chat starts in plan mode (not /plan in this chat).
        if c.newBranch, let m = planMessage(t), !m.isEmpty || !imgs.isEmpty || !fs.isEmpty {
            c.run { do { try await c.startOnBranch(m, images: imgs, files: fs, plan: true) } catch { restore(); throw error } }; return
        }
        if imgs.isEmpty, fs.isEmpty, c.commands.contains(where: { $0.name == name }) {
            c.run { do { try await c.execute(t) } catch { restore(); throw error } }; return
        }
        // New branch: the Mac sends the text, the photos and the files to the new chat.
        if c.newBranch, !t.isEmpty || !imgs.isEmpty || !fs.isEmpty {
            c.run { do { try await c.startOnBranch(t, images: imgs, files: fs) } catch { restore(); throw error } }; return
        }
        c.run(waits: false) { do { try await c.prompt(t, images: imgs, files: fs) } catch { restore(); throw error } }
    }
}

/// Downscale to 1600 px and JPEG-encode so a photo stays well under the gateway's 16 MB body cap.
func jpeg(_ d: Data) -> Data? {
    guard let img = UIImage(data: d) else { return nil }
    let s = min(1, 1600 / max(img.size.width, img.size.height))
    let size = CGSize(width: img.size.width * s, height: img.size.height * s)
    return UIGraphicsImageRenderer(size: size).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }.jpegData(compressionQuality: 0.7)
}

/// Queue edit: the text and the attachments of a queued message. The images and files that you keep stay as they are,
/// and the message keeps its place in the queue. Remove and add show only when the Mac can keep attachments
/// (`queue-edit`); else the message is text only.
struct QueueEditSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let item: J
    private let atts: [(type: String, id: String, name: String)]
    @State private var text: String
    /// Indexes into `atts` that the user removed.
    @State private var removed = Set<Int>()
    @State private var images: [Data] = []
    @State private var files: [Attachment] = []
    @State private var picks: [PhotosPickerItem] = []
    @State private var showPhotos = false
    @State private var importing = false
    @State private var failed: String?
    init(item: J) {
        self.item = item
        atts = queueAttachments(item["content"]) ?? []
        _text = State(initialValue: queueEditText(item["content"]))
    }
    private var id: String { item["id"] as? String ?? "" }
    private var kept: [Int] { atts.indices.filter { !removed.contains($0) } }
    var body: some View {
        let saving = c.editingQueued?.id == id && c.editingQueued?.saving == true
        let gone = !c.queued.contains { $0["id"] as? String == id }
        let canAdd = c.queueEditsAttachments(item)
        let empty = text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && kept.isEmpty && images.isEmpty && files.isEmpty
        NavigationStack {
            Form {
                if let failed { Section { Label(failed, systemImage: "exclamationmark.circle.fill").foregroundStyle(.red) } }
                else if gone && !saving { Section { Text("This message is not in the queue any more. It may have already started sending.").foregroundStyle(.secondary) } }
                Section { TextField("Message", text: $text, axis: .vertical).lineLimit(3...12) }
                if !atts.isEmpty || canAdd {
                    Section {
                        if !kept.isEmpty || !images.isEmpty || !files.isEmpty { ScrollView(.horizontal) { HStack { tiles } } }
                        if canAdd {
                            Menu {
                                Button { showPhotos = true } label: { Label("Photos", systemImage: "photo") }
                                Button { importing = true } label: { Label("Files", systemImage: "doc") }
                            } label: { Label("Add photo or file", systemImage: "plus") }
                        }
                    } header: { Text("Attachments") }
                }
                if saving, let s = c.sendStatus { Section { HStack(spacing: 8) { ProgressView(); Text(s) }.foregroundStyle(.secondary) } }
            }
            .disabled(saving)
            .navigationTitle("Edit queued message").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(saving) }
                ToolbarItem(placement: .confirmationAction) {
                    if saving { ProgressView() } else { Button("Save") { save() }.disabled(gone || empty) }
                }
            }
            .photosPicker(isPresented: $showPhotos, selection: $picks, maxSelectionCount: 4, matching: .images)
            .fileImporter(isPresented: $importing, allowedContentTypes: [.item], allowsMultipleSelection: true) { res in
                do { for url in try res.get() { files.append(try Attachment.load(url)) } } catch { failed = userText(error) }
            }
            .onChange(of: picks) { _, items in
                Task {
                    for it in items { if let d = try? await it.loadTransferable(type: Data.self), let j = jpeg(d) { images.append(j) } }
                    picks = []
                }
            }
        }
        .interactiveDismissDisabled(saving)
    }
    @ViewBuilder private var tiles: some View {
        ForEach(kept, id: \.self) { i in
            let a = atts[i]
            if a.type == "image" {
                Thumb(id: a.id, size: CGSize(width: 64, height: 64), zooms: false).overlay(alignment: .topTrailing) { remove("Remove image") { removed.insert(i) } }
            } else { chip(a.name) { removed.insert(i) } }
        }
        ForEach(images.indices, id: \.self) { i in
            Image(uiImage: UIImage(data: images[i]) ?? UIImage()).resizable().scaledToFill().frame(width: 64, height: 64)
                .clipShape(RoundedRectangle(cornerRadius: 8)).accessibilityLabel("Image")
                .overlay(alignment: .topTrailing) { remove("Remove image") { images.remove(at: i) } }
        }
        ForEach(files) { f in chip(f.name) { files.removeAll { $0.id == f.id } } }
    }
    private func remove(_ label: LocalizedStringKey, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: "xmark.circle.fill") }
            .buttonStyle(.borderless).accessibilityLabel(label)
    }
    private func chip(_ name: String, _ onRemove: @escaping () -> Void) -> some View {
        HStack(spacing: 6) {
            Image(systemName: "doc").foregroundStyle(.secondary)
            Text(verbatim: name).font(.footnote).lineLimit(1).frame(maxWidth: 140)
            Button(action: onRemove) { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) }
                .buttonStyle(.borderless).accessibilityLabel("Remove \(name)")
        }
        .padding(.horizontal, 10).frame(height: 64).background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 8))
    }
    private func save() {
        let t = text, keep = kept.map { atts[$0].id }, imgs = images, fs = files
        failed = nil
        Task {
            // The Mac's 409: the message changed or started to send since the editor opened, so this editor is stale: it
            // closes and the reason shows on the chat. Another failure keeps the editor open with your changes and shows
            // the reason here (the toast is under the sheet).
            do { if try await c.saveQueued(item, text: t, keep: keep, images: imgs, files: fs) { dismiss() } }
            catch is CancellationError {}
            catch let f as Fail where f.status == 409 { c.error = userText(f); dismiss() }
            catch { failed = userText(error) }
        }
    }
}

/// Your message while it goes to the Mac: the same bubble as a sent message, faded, with "Sending…" under it.
struct OutgoingView: View {
    let o: Outgoing
    var body: some View {
        VStack(alignment: .trailing, spacing: 4) {
            HStack {
                Spacer(minLength: 48)
                VStack(alignment: .trailing, spacing: 4) {
                    if o.attachments > 0 { Label("\(o.attachments) attachment(s)", systemImage: "paperclip").font(.caption) }
                    if !o.text.isEmpty { Text(verbatim: o.text) }
                }
                .padding(.horizontal, 14).padding(.vertical, 10)
                .background(Color(.secondarySystemFill), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            }
            .opacity(0.55)
            HStack(spacing: 6) { ProgressView().controlSize(.mini); Text("Sending…") }.font(.caption2).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
        .accessibilityElement(children: .combine)
    }
}

/// Option buttons (Composer Plus `optionPicks`): one button per option of the answer; a tap sends "Option N: …" as your
/// message. The recommended option is marked. While a pick is sent, every button is off (one pick at a time).
struct OptionButtons: View {
    @EnvironmentObject var c: Client
    let offer: OptionOffer
    var body: some View {
        let busy = c.current.map { c.optionBusy.contains($0) } ?? true
        VStack(alignment: .leading, spacing: 6) {
            ForEach(offer.options, id: \.n) { o in
                Button {
                    UISelectionFeedbackGenerator().selectionChanged()
                    c.run(waits: false) { try await c.pickOption(offer, o.n) }
                } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(verbatim: "\(o.n).").foregroundStyle(.secondary).monospacedDigit()
                        Text(verbatim: o.label).multilineTextAlignment(.leading)
                        if o.recommended { Text("Recommended").font(.caption2).padding(.horizontal, 5).background(Color(.tertiarySystemFill), in: Capsule()) }
                    }
                    .font(.subheadline).frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.bordered).tint(o.recommended ? .accentColor : .secondary)
                .disabled(busy)
                .accessibilityLabel(Text(o.recommended ? "Option \(o.n): \(o.label), recommended" : "Option \(o.n): \(o.label)"))
                .accessibilityHint(Text("Sends this option as your message"))
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text("Options of this answer"))
    }
}

/// Approve button (Composer Plus `approveButton`): one button per approval sentence, with the whole sentence. A tap asks
/// once (the full sentence), then sends the exact sentence as your message. One send at a time (the option guard).
struct ApproveButtons: View {
    @EnvironmentObject var c: Client
    let offer: ApprovalOffer
    /// The sentence and the chat of the tap: the confirmation sends only into that chat.
    @State private var asking: (sid: String, sentence: String)?
    var body: some View {
        let busy = c.current.map { c.optionBusy.contains($0) } ?? true
        let w = approveWords(macLang: c.macLang)
        VStack(alignment: .leading, spacing: 6) {
            // One quiet card per sentence (the Mac's outlined button: thin accent border, the sentence as plain text), with
            // its own Onayla button that never wraps. The sentence is text, not a tinted link.
            ForEach(offer.sentences, id: \.self) { s in
                VStack(alignment: .trailing, spacing: 8) {
                    Text(verbatim: s.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression))
                        .font(.subheadline).foregroundStyle(Color.secondary).multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityHidden(true) // the button below reads the whole sentence
                    Button { UISelectionFeedbackGenerator().selectionChanged(); asking = c.current.map { ($0, s) } } label: {
                        Text(verbatim: w.button).font(.subheadline.weight(.semibold)).lineLimit(1).fixedSize()
                    }
                    .buttonStyle(.borderedProminent).controlSize(.small)
                    .disabled(busy)
                    .accessibilityLabel(Text(verbatim: "\(w.button): \(s)"))
                    .accessibilityHint(Text(verbatim: w.hint))
                }
                .padding(12)
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color.accentColor.opacity(0.6), lineWidth: 1))
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: w.group))
        .confirmationDialog(Text(verbatim: w.confirm), isPresented: Binding(get: { asking != nil }, set: { if !$0 { asking = nil } }), titleVisibility: .visible, presenting: asking) { a in
            Button(w.button) { let o = offer; c.run(waits: false) { try await c.approve(a.sid, o, a.sentence) } }
            Button(w.cancel, role: .cancel) {}
        } message: { a in Text(verbatim: a.sentence) }
    }
}

struct LineView: View {
    @EnvironmentObject var c: Client
    let line: Line
    var live = false
    var onEdit: ((String) -> Void)? = nil
    /// Quote in reply: puts this answer as a quote in the composer.
    var onQuote: ((String) -> Void)? = nil
    /// Turn rollback (Composer Plus): nil when this row cannot be rolled back.
    var onRollback: (() -> Void)? = nil
    /// Approve button: the sentences whose button shows now for this answer.
    var onayButtons: Set<String> = []
    /// Damon reply card: the reply's title, time and For you line above its text (client.js ReplyCard); `part`: the topic
    /// of the reply that this card shows (empty for a failed turn).
    var card = false
    var part: String? = nil
    /// Damon reply card: New (this phone's read mark).
    var unread = false
    /// The option buttons show under this answer: the answer hides its numbered list (Mac optionPicks, 2026-11-23).
    var optionButtons = false
    /// A text that a stop cut, in the Damon chat with Assistant messages only (no turn row there): its Stopped mark.
    var stopped = false
    @State private var open = false
    /// Starts open: only the screenshot test sets it (it renders a card without a tap); false (the app) keeps the tap toggle.
    var startsOpen = false
    @State private var copied = false
    @State private var selecting = false
    /// The text that this row shows: the card's topic of a split reply, else the whole line (Copy, Share, Quote, Select Text).
    private var shown: String { line.kind == .assistant ? part ?? line.text : line.text }
    var body: some View {
        content
            .onAppear { if startsOpen { open = true } }
            .contextMenu {
            Button { UIPasteboard.general.string = [shown, line.output].compactMap { $0 }.joined(separator: "\n\n") } label: { Label("Copy", systemImage: "doc.on.doc") }
            if line.kind == .assistant || line.kind == .reasoning, !live { Button { selecting = true } label: { Label("Select Text", systemImage: "selection.pin.in.out") } }
            if line.kind == .assistant, !live { ShareLink(item: shown) { Label("Share", systemImage: "square.and.arrow.up") } }
            if line.kind == .assistant, !live, let onQuote { Button { onQuote(shown) } label: { Label("Quote", systemImage: "quote.opening") } }
            // Copy message link (Composer Plus): the chat's link and this message's seq; dsh on the Mac opens it.
            if line.kind == .user || line.kind == .assistant, !live, let seq = line.seq, let sid = c.current {
                Button { UIPasteboard.general.string = messageLink(sid, seq); UINotificationFeedbackGenerator().notificationOccurred(.success) } label: { Label("Copy message link", systemImage: "link") }
            }
            if line.kind == .user {
                if let onEdit { Button { onEdit(line.text) } label: { Label("Edit", systemImage: "pencil") } }
                if let onRollback { Button(action: onRollback) { Label("Roll back to before this message", systemImage: "arrow.uturn.backward") } }
                Button { let l = line; c.run(waits: false) { try await c.resend(l) } } label: { Label("Resend", systemImage: "arrow.clockwise") }
            }
            if line.kind == .assistant, let p = promptLine(before: line.id, in: c.transcript) {
                Button { c.run(waits: false) { try await c.resend(p) } } label: { Label("Regenerate", systemImage: "arrow.triangle.2.circlepath") }
            }
        }
        .sheet(isPresented: $selecting) {
            NavigationStack {
                SelectableText(text: shown)
                    .navigationTitle("Select Text").navigationBarTitleDisplayMode(.inline)
                    .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { selecting = false } } }
            }
        }
    }
    @ViewBuilder var content: some View {
        switch line.kind {
        case .user:
            VStack(alignment: .trailing, spacing: 6) {
                if !line.images.isEmpty {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) { ForEach(line.images, id: \.self) { Thumb(id: $0) } }
                    }
                    .defaultScrollAnchor(.trailing).padding(.leading, 48)
                }
                if !line.text.isEmpty {
                    HStack { Spacer(minLength: 48); Text(line.text).textSelection(.enabled).padding(.horizontal, 14).padding(.vertical, 10).background(Color(.secondarySystemFill), in: RoundedRectangle(cornerRadius: 18, style: .continuous)) }
                }
                // A message link in your message: a tap opens that message.
                ForEach(Array(links.prefix(3).enumerated()), id: \.offset) { _, l in
                    openLink(l).font(.caption).buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.small)
                }
            }.frame(maxWidth: .infinity, alignment: .trailing)
        case .assistant:
            VStack(alignment: .leading, spacing: 6) {
                let head = card ? replyHead(part ?? line.text) : ReplyHead(body: optionButtons ? dropOptionList(line.text) : line.text)
                if card { cardHead(title: head.title, forYou: head.forYou, unread: unread) }
                // Assistant callouts: only in the assistant chat, as on the Mac.
                if !head.body.isEmpty { Markdown(text: head.body, callouts: c.current != nil && c.current == c.assistantId, calloutLang: c.macLang, onayButtons: onayButtons, images: cardImages).frame(maxWidth: .infinity, alignment: .leading) }
                // A card's option list: the buttons under it, or (an older card) the options as a plain list (the Mac's card).
                if card, !optionButtons, !head.options.isEmpty {
                    VStack(alignment: .leading, spacing: 4) { ForEach(head.options, id: \.n) { o in Text(verbatim: "\(o.n). \(o.label)") } }
                        .font(.subheadline).foregroundStyle(.secondary).textSelection(.enabled)
                }
                if stopped { Text(String(localized: "Stopped")).font(.caption).foregroundStyle(.secondary) }
                if !live {
                    Button {
                        UIPasteboard.general.string = part ?? line.text; UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        copied = true
                        Task { try? await Task.sleep(for: .seconds(1.5)); copied = false }
                    } label: {
                        Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.caption).foregroundStyle(.secondary).frame(width: 32, height: 28).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).accessibilityLabel(copied ? "Copied" : "Copy")
                }
            }
        case .reasoning:
            // Only inside an open step group (StepsView), which is the fold: the text shows at once.
            Text(line.text).font(.footnote).foregroundStyle(.secondary).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
        case .command: Label(line.text, systemImage: "chevron.right").font(.footnote.monospaced()).foregroundStyle(.secondary)
        case .tool:
            // Codex-style: one row per call, status icon, tap to see full arguments + output. A command tool opens
            // as the shell card (Kabuk / Çıktı), like the desktop's open step.
            let isCommand = stepKind(line.tool ?? "") == "commands"
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 6) {
                    // an interrupted call from an earlier turn never gets output; only the turn in flight may spin
                    if callRuns { ProgressView().controlSize(.mini) }
                    else if isCommand { Image(systemName: line.failed ? "xmark.circle" : "terminal").foregroundStyle(line.failed ? Color.red : .secondary) }
                    else { Image(systemName: line.failed ? "xmark.circle" : line.output == nil ? "terminal" : "checkmark.circle").foregroundStyle(line.failed ? Color.red : .secondary) }
                    Text(line.text).lineLimit(open ? nil : 1)
                    Spacer(minLength: 0)
                    if line.output?.isEmpty == false || line.args?.isEmpty == false {
                        Image(systemName: isCommand ? "chevron.down" : "chevron.right").font(.caption2.weight(.semibold)).rotationEffect(.degrees(open ? (isCommand ? 180 : 90) : 0))
                    }
                }
                .font(.footnote.monospaced()).foregroundStyle(.secondary)
                if open, isCommand, line.args?.isEmpty == false || line.output?.isEmpty == false || callRuns { commandCard }
                else if open, let a = line.args, !a.isEmpty {
                    Text(a).font(.caption.monospaced()).foregroundStyle(.tertiary).textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 22)
                }
                if open, !isCommand, let o = line.output, !o.isEmpty {
                    Text(o).font(.caption.monospaced()).foregroundStyle(line.failed ? .red : .secondary).textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading).padding(8).padding(.trailing, 28)
                        .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .overlay(alignment: .topTrailing) {
                            // output only; the context menu's Copy still copies call + output
                            Button {
                                UIPasteboard.general.string = o; UIImpactFeedbackGenerator(style: .light).impactOccurred()
                                copied = true
                                Task { try? await Task.sleep(for: .seconds(1.5)); copied = false }
                            } label: {
                                Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.caption2).foregroundStyle(.secondary).frame(width: 32, height: 28).contentShape(Rectangle())
                            }
                            .buttonStyle(.plain).accessibilityLabel(copied ? "Copied" : "Copy output")
                        }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            .onTapGesture { withAnimation { open.toggle() } }
            .accessibilityAddTraits(.isButton)
        case .turn: EmptyView() // shown by TurnRow
        case .result: tap(Text(line.text).font(.caption.monospaced()).foregroundStyle(.secondary).padding(8)
            .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10, style: .continuous)), 6)
        case .error:
            VStack(alignment: .leading, spacing: 6) {
                if card { cardHead(title: String(localized: "replies.failed", defaultValue: "The turn failed", bundle: uiStrings), forYou: "", failed: true, unread: unread) }
                tap(Label(line.text, systemImage: "exclamationmark.triangle").font(.caption.monospaced()).foregroundStyle(.red), 6)
                if !c.running, let p = retryPrompt(for: line.id, in: c.transcript) {
                    Button { c.run(waits: false) { try await c.resend(p) } } label: { Label("Retry", systemImage: "arrow.clockwise").font(.footnote.weight(.medium)) }
                        .buttonStyle(.bordered).controlSize(.small).tint(.secondary)
                }
            }
        }
    }
    /// The Mac's images of an assistant line: `reply-image` gives image i of its text (`replyImages`). Every assistant
    /// line, not only a Damon card (Furkan, 2026-12-07: an image showed on the Mac but not in Tether).
    private var cardImages: CardImages? {
        guard line.kind == .assistant, let sid = c.current, let seq = line.seq else { return nil }
        return CardImages(sid: sid, seq: seq, all: cardImageList(line))
    }
    /// The message links in a user row (Copy message link).
    private var links: [(range: Range<String.Index>, sessionId: String, seq: Int)] { line.kind == .user ? parseMessageLink(line.text) : [] }
    private func openLink(_ l: (range: Range<String.Index>, sessionId: String, seq: Int)) -> some View {
        Button { c.openMessage(l.sessionId, seq: l.seq) } label: {
            Label(l.sessionId == c.current ? String(localized: "Open message #\(l.seq)") : String(localized: "Open message #\(l.seq) in “\(c.title(l.sessionId))”"), systemImage: "link")
        }
    }
    /// The top of a Damon reply card (client.js ReplyCard): the time, the title, the highlighted For you line. All are
    /// the Mac's data (verbatim) and can be selected.
    @ViewBuilder private func cardHead(title: String, forYou: String, failed: Bool = false, unread: Bool = false) -> some View {
        if unread || line.time != nil {
            HStack(spacing: 8) {
                if unread {
                    Text(String(localized: "replies.new", defaultValue: "New", bundle: uiStrings)).font(.caption2.weight(.bold))
                        .padding(.horizontal, 7).padding(.vertical, 1).background(Color.accentColor.opacity(0.18), in: Capsule())
                }
                if let t = line.time { Text(t, format: .dateTime.hour().minute()).font(.caption.monospacedDigit()).foregroundStyle(.secondary) }
            }
        }
        if !title.isEmpty { Text(verbatim: title).font(.headline).foregroundStyle(failed ? Color.red : .primary).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.isHeader) }
        if !forYou.isEmpty {
            Text(verbatim: "\(String(localized: "replies.forYou", defaultValue: "For you", bundle: uiStrings)): \(forYou)").font(.subheadline.weight(.semibold)).textSelection(.enabled)
                .padding(.horizontal, 10).padding(.vertical, 6).frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.orange.opacity(0.16), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        }
    }
    /// The open step of a command tool (Furkan's example, 2026-12-16): a dark rounded card with a thin line on the
    /// left, the shell header and its command, a divider, the output header, and "Çalıştırılıyor" at the bottom
    /// right while the command runs. Long output folds to `commandOutputFoldLines` lines until expanded.
    @State private var outputOpen = false
    @State private var copiedCommand = false
    /// This call runs now: no output yet, in the turn in flight (an interrupted call of an earlier turn never gets output).
    private var callRuns: Bool { line.output == nil && c.running && inCurrentTurn(line.id, in: c.transcript) }
    @ViewBuilder private var commandCard: some View {
        // The `command`/`cmd` of the args gets the `$ ` prefix and Copy command. Args without one (terminal_* tools) or
        // args cut before parsing (compactJSON's limit) show as raw text, without the prefix and the button.
        let cmd = commandText(line.args)
        let out = foldedOutput(line.output ?? "")
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 6) {
                Text("Shell").font(.subheadline).foregroundStyle(.primary)
                Spacer(minLength: 0)
                if let cmd {
                    Button {
                        UIPasteboard.general.string = cmd; UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        copiedCommand = true
                        Task { try? await Task.sleep(for: .seconds(1.5)); copiedCommand = false }
                    } label: {
                        Image(systemName: copiedCommand ? "checkmark" : "doc.on.doc").font(.footnote).foregroundStyle(.secondary).frame(width: 44, height: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).accessibilityLabel(copiedCommand ? "Copied" : "Copy command")
                }
            }
            if let cmd {
                Text(verbatim: "$ \(cmd)").font(.footnote.monospaced()).foregroundStyle(.primary).textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else if let a = line.args, !a.isEmpty {
                Text(verbatim: a).font(.footnote.monospaced()).foregroundStyle(.secondary).textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            Divider()
            HStack(spacing: 6) {
                Text("Output").font(.subheadline).foregroundStyle(.primary)
                Spacer(minLength: 0)
                if out.foldable {
                    Button { withAnimation { outputOpen.toggle() } } label: {
                        Image(systemName: outputOpen ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right").font(.footnote).foregroundStyle(.secondary).frame(width: 44, height: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(outputOpen ? Text("Collapse output") : Text("Expand output"))
                    .accessibilityValue(Text(outputOpen ? "Expanded" : "Collapsed"))
                }
                if let o = line.output, !o.isEmpty {
                    Button {
                        UIPasteboard.general.string = o; UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        copied = true
                        Task { try? await Task.sleep(for: .seconds(1.5)); copied = false }
                    } label: {
                        Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.footnote).foregroundStyle(.secondary).frame(width: 44, height: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).accessibilityLabel(copied ? "Copied" : "Copy output")
                }
            }
            if let o = line.output, !o.isEmpty {
                Text(verbatim: outputOpen ? o : out.text).font(.footnote.monospaced()).foregroundStyle(line.failed ? .red : .primary).textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            if callRuns {
                HStack { Spacer(minLength: 0); Text("Running…").font(.footnote).foregroundStyle(.secondary) }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemFill), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        // the thin left line sits in the card's padding, clear of the text
        .overlay(alignment: .leading) { Rectangle().fill(Color(.separator)).frame(width: 1).padding(.vertical, 14).padding(.leading, 7) }
    }
    /// Long tool output stays collapsed until tapped.
    func tap(_ v: some View, _ n: Int) -> some View {
        v.lineLimit(open ? nil : n).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle()).onTapGesture { withAnimation { open.toggle() } }
    }
}

/// The end of the open chat while a turn runs: the streaming thinking and reply, and "Working…" with the turn's time.
/// It observes `LiveText`, so a token redraws only this, not the chat's rows or the other screens.
struct LiveTail: View {
    @EnvironmentObject var c: Client
    @ObservedObject var text: LiveText
    /// Fallback when the turn/start event carried no time.
    let turnStart: Date?
    /// False while the chat's own rows already show the running step group (`hasLiveSteps`): no second header.
    var showsReasoning = true
    let closed: (AnyHashable) -> Void
    var body: some View {
        if showsReasoning, !text.reasoning.isEmpty { StepsView(lines: [Line(kind: .reasoning, text: text.reasoning)], live: true, anchor: "live-thinking", closed: closed) }
        let streaming = c.liveReply(text.streaming)
        if !streaming.isEmpty { LineView(line: Line(kind: .assistant, text: streaming), live: true) }
        // upload/send progress first, so a large file never looks like a dead Send button
        if let s = c.sendStatus ?? (c.running && streaming.isEmpty && text.reasoning.isEmpty && c.transcript.last?.kind != .tool ? String(localized: "Working…") : nil) {
            HStack(spacing: 6) {
                ProgressView().controlSize(.small); Text(s)
                // elapsed time tells a slow turn apart from a stuck one
                if c.running, let t = c.turnStartedAt ?? turnStart {
                    TimelineView(.periodic(from: t, by: 1)) { ctx in Text(elapsedText(Int(ctx.date.timeIntervalSince(t)))).monospacedDigit().foregroundStyle(.tertiary) }
                }
            }.font(.footnote).foregroundStyle(.secondary)
        }
    }
}

/// How far the chat is from its end, in points (0 at the end). `contentOffset` counts from the top inset.
func bottomGap(_ g: ScrollGeometry) -> CGFloat { maxOffset(g) - g.contentOffset.y }
/// The transcript already draws the running step group (its live header says what runs): LiveTail must not draw a
/// second "Analyzing the request" row for the same work.
func hasLiveSteps(_ rows: [ChatRow]) -> Bool {
    guard case .steps(_, let live)? = rows.last else { return false }
    return live
}
/// The offset at the end of the content: the last row sits just above the bottom inset (the composer).
func maxOffset(_ g: ScrollGeometry) -> CGFloat { g.contentSize.height + g.contentInsets.bottom - g.containerSize.height }
/// Follow the end or not after a scroll phase change: your drag stops it; when your scroll comes to rest near the end
/// (40 pt), it starts again. A scroll of the app (`.animating`: ↓, Find, Open message) keeps what the app chose.
func scrollFollow(from old: ScrollPhase, to new: ScrollPhase, gap: CGFloat, follow: Bool) -> Bool {
    switch new {
    case .interacting: false
    case .idle: old == .animating || old == .tracking ? follow : gap <= 40 // a tap (tracking, no drag) changes nothing
    default: follow
    }
}
/// A chat that just opened keeps following until it really sits at its end: a lazy list's first scroll to "end" can
/// overshoot (rows are estimated), and then the messages sit above the screen. 1 pt: a rounded offset is still the end.
func openingFollows(gap: CGFloat) -> Bool { gap > 1 }
/// A right swipe that starts at the left edge: the Damon chat's Main menu (the button it had is gone).
func menuSwipe(start: CGPoint, translation: CGSize) -> Bool {
    start.x < 24 && translation.width > 60 && translation.width > abs(translation.height) * 1.5
}

/// Thinking and tool calls in a row, folded into one line as in DSH desktop: "Read files and searched code" with an
/// icon and a chevron; tap to see each step. The step that runs now says what it does and stays folded too.
struct StepsView: View {
    let lines: [Line]
    let live: Bool
    /// The header's scroll id; the first step's id when nil.
    var anchor: AnyHashable? = nil
    /// After a tap closes the group, with the header's id: the chat keeps the header on screen.
    var closed: ((AnyHashable) -> Void)? = nil
    @State private var open = false
    var body: some View {
        // A plain row, never a pinned Section: a pinned header that changes with a tool call could flash the chat
        // blank (Furkan, 2026-12-07), and a group that turns from live to done would change its view type.
        VStack(alignment: .leading, spacing: 10) { header; steps }
    }
    private var header: some View {
        let (title, kind) = stepsTitle(lines, live: live)
        return Button {
            let closing = open
            withAnimation(.snappy) { open.toggle() }
            if closing { closed?(anchor ?? AnyHashable(lines[0].id)) }
        } label: {
            HStack(spacing: 6) {
                if live { RunningSpinner(size: 13) } else { Image(systemName: stepIcon(kind)).frame(width: 14) }
                Text(title).lineLimit(1)
                Image(systemName: "chevron.down").font(.caption2.weight(.semibold)).rotationEffect(.degrees(open ? 180 : 0))
                Spacer(minLength: 0)
            }
            .font(.footnote).foregroundStyle(Color.secondary).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityValue(Text(open ? "Expanded" : "Collapsed"))
        // Opaque while pinned: the steps scroll under it.
        .padding(.vertical, 4).background(Color(.systemBackground))
        .id(anchor ?? AnyHashable(lines[0].id))
    }
    @ViewBuilder private var steps: some View {
        if open {
            VStack(alignment: .leading, spacing: 10) {
                ForEach(lines) { l in LineView(line: l, live: live && l.id == lines.last?.id && l.kind == .reasoning) }
            }
            .padding(.leading, 10).overlay(alignment: .leading) { Rectangle().fill(Color(.separator)).frame(width: 1) }
        }
    }
    private func stepIcon(_ k: String) -> String {
        switch k {
        case "read", "readImage": "doc.text"
        case "search": "magnifyingglass"
        case "write", "edit": "pencil"
        case "commands", "code": "terminal"
        case "webSearch", "webFetch": "globe"
        case "subagents": "person.2"
        case "plan": "checklist"
        case "questions": "questionmark.bubble"
        case "thinking": "brain"
        default: "wrench.and.screwdriver"
        }
    }
}

/// A finished turn's summary row, as in DSH desktop: "Completed in 1m 5s" with a thin line under it. Tap to show or
/// hide the turn's steps; the answer stays visible. A failed or stopped turn shows "Failed" / "Stopped" and stays open.
struct TurnRow: View {
    let line: Line
    let foldable: Bool
    let open: Bool
    let toggle: () -> Void
    var body: some View {
        Button(action: toggle) {
            HStack(spacing: 4) {
                Text(line.text).monospacedDigit().lineLimit(1)
                if foldable { Image(systemName: "chevron.down").font(.caption2.weight(.semibold)).rotationEffect(.degrees(open ? 180 : 0)) }
                Spacer(minLength: 0)
            }
            .font(.footnote).foregroundStyle(line.failed ? Color.red.opacity(0.8) : Color.secondary)
            .padding(.bottom, 8).contentShape(Rectangle())
            .overlay(alignment: .bottom) { Rectangle().fill(Color(.separator)).frame(height: 0.5) }
        }
        .buttonStyle(.plain).disabled(!foldable)
        .accessibilityValue(foldable ? Text(open ? "Expanded" : "Collapsed") : Text(""))
    }
}

/// Inline Markdown via AttributedString; fenced code blocks get a monospaced box with a Copy button.
/// Sent-image thumbnail, fetched lazily from DSH; tap for full screen.
struct Thumb: View {
    @EnvironmentObject var c: Client
    let id: String
    var size = CGSize(width: 120, height: 160)
    /// A tap opens the image full screen (not in the queue editor: the cover would close the sheet's own view).
    var zooms = true
    @State private var img: UIImage?
    @State private var failed = false
    @State private var full = false
    var body: some View {
        Group {
            if let img { Image(uiImage: img).resizable().scaledToFill() }
            else if failed { Image(systemName: "photo").font(.title2).foregroundStyle(.secondary) }
            else { ProgressView() }
        }
        .frame(width: size.width, height: size.height).background(Color(.secondarySystemFill))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .contentShape(Rectangle())
        .onTapGesture { if zooms, img != nil { full = true } }
        .accessibilityElement().accessibilityLabel("Image").accessibilityAddTraits(zooms ? .isButton : [])
        .task { img = await c.image(id); failed = img == nil }
        .fullScreenCover(isPresented: $full) {
            if let img { ImageViewer(img: img) { full = false } }
        }
    }
}

/// Pinch/double-tap zoom + share; zoom is clamped to 1…5×.
func zoomClamp(_ s: CGFloat) -> CGFloat { min(max(s, 1), 5) }

/// Read-only UITextView: SwiftUI Text only selects whole blocks, this allows partial selection like ChatGPT's "Select Text".
struct SelectableText: UIViewRepresentable {
    let text: String
    func makeUIView(context: Context) -> UITextView {
        let v = UITextView()
        v.isEditable = false; v.isSelectable = true; v.alwaysBounceVertical = true
        v.font = .preferredFont(forTextStyle: .body); v.adjustsFontForContentSizeCategory = true
        v.textContainerInset = UIEdgeInsets(top: 16, left: 12, bottom: 24, right: 12)
        v.text = text
        return v
    }
    func updateUIView(_ v: UITextView, context: Context) { if v.text != text { v.text = text } }
}

struct ImageViewer: View {
    let img: UIImage
    let close: () -> Void
    @State private var scale: CGFloat = 1
    @State private var base: CGFloat = 1
    @State private var off: CGSize = .zero
    @State private var offBase: CGSize = .zero
    var body: some View {
        ZStack(alignment: .top) {
            Color.black.ignoresSafeArea()
            Image(uiImage: img).resizable().scaledToFit()
                .scaleEffect(scale).offset(off)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .gesture(MagnifyGesture()
                    .onChanged { scale = zoomClamp(base * $0.magnification) }
                    .onEnded { _ in base = scale; if scale == 1 { off = .zero; offBase = .zero } })
                .simultaneousGesture(DragGesture()
                    .onChanged { g in
                        if scale > 1 { off = CGSize(width: offBase.width + g.translation.width, height: offBase.height + g.translation.height) }
                    }
                    .onEnded { g in
                        if scale > 1 { offBase = off } else if g.translation.height > 120 { close() }
                    })
                .onTapGesture(count: 2) {
                    withAnimation(.spring(duration: 0.3)) {
                        scale = scale > 1 ? 1 : 2.5; base = scale; off = .zero; offBase = .zero
                    }
                }
                .accessibilityLabel("Image")
            HStack {
                Button(action: close) { Image(systemName: "xmark.circle.fill").font(.title).symbolRenderingMode(.palette).foregroundStyle(.white, .white.opacity(0.25)) }
                    .accessibilityLabel("Close")
                Spacer()
                ShareLink(item: Image(uiImage: img), preview: SharePreview("Image", image: Image(uiImage: img))) {
                    Image(systemName: "square.and.arrow.up.circle.fill").font(.title).symbolRenderingMode(.palette).foregroundStyle(.white, .white.opacity(0.25))
                }.accessibilityLabel("Share")
            }.padding()
        }
    }
}

struct Markdown: View {
    let text: String
    /// Assistant callouts: the boxes of the assistant chat (`calloutLang`: the Mac's Composer Plus language); nil elsewhere.
    var callouts = false
    var calloutLang: String? = nil
    /// Approve button: the sentences whose button shows under this answer (their block is hidden: the button holds them).
    var onayButtons: Set<String> = []
    /// A Damon reply card: its Markdown images show as pictures from the Mac (else Apple's Markdown shows the alt text).
    var images: CardImages? = nil
    var body: some View {
        // As on the Mac: a button-worthy `onay` sentence shows once, as plain gray text when it has no button now; a block
        // that never gets a button stays a code block.
        let onay = text.range(of: "onay", options: .caseInsensitive) == nil ? [] : Set(onayBlocks(text).filter(approvable))
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(mdBlocks(text).enumerated()), id: \.offset) { _, b in
                let sentence = b.code && b.lang.lowercased() == "onay" ? b.text.trimmingCharacters(in: jsTrim) : nil
                if let sentence, onayButtons.contains(sentence) { EmptyView() }
                else if let sentence, onay.contains(sentence) { Text(verbatim: sentence).foregroundStyle(.secondary).textSelection(.enabled) }
                else if b.code {
                    CodeBlock(text: b.text, lang: b.lang)
                } else {
                    VStack(alignment: .leading, spacing: 6) {
                        ForEach(Array((callouts ? mdCallouts(mdParts(b.text)) : mdParts(b.text).map(MdBlock.part)).enumerated()), id: \.offset) { _, p in
                            switch p {
                            case .part(.line(let l)): MdRow(raw: l, images: images)
                            case .part(.table(let rows)): MdTable(rows: rows)
                            case .callout(let kind, let title, let lines): CalloutBox(kind: kind, title: title, lines: lines, label: calloutLabel(kind, macLang: calloutLang), images: images)
                            }
                        }
                    }.textSelection(.enabled)
                }
            }
        }
    }
}

/// One Assistant callout: a colored box with its label, or `[!DETAILS]` as a closed section that opens with a tap.
struct CalloutBox: View {
    let kind: String, title: String, lines: [String], label: String
    var images: CardImages? = nil
    @State private var open = false
    private var color: Color {
        switch kind {
        case "result": .green
        case "problem": .red
        case "approval": .accentColor
        case "questions": .purple
        case "important": .orange
        case "running": .secondary
        default: Color(.separator)
        }
    }
    var body: some View {
        let content = VStack(alignment: .leading, spacing: 4) { ForEach(Array(lines.enumerated()), id: \.offset) { _, l in MdRow(raw: l, images: images) } }
        if kind == "details" {
            DisclosureGroup(isExpanded: $open) { content.padding(.top, 4) } label: { Text(verbatim: title.isEmpty ? label : title).bold() }
                .padding(.horizontal, 12).padding(.vertical, 8)
                .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(color))
        } else {
            VStack(alignment: .leading, spacing: 4) { Text(verbatim: label).font(.subheadline.bold()).foregroundStyle(color); content }
                .padding(.horizontal, 12).padding(.vertical, 8).frame(maxWidth: .infinity, alignment: .leading)
                .background(color.opacity(0.09), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(alignment: .leading) { UnevenRoundedRectangle(topLeadingRadius: 8, bottomLeadingRadius: 8).fill(color).frame(width: 3) }
                .accessibilityElement(children: .combine)
        }
    }
}

/// Codex-style fenced code: language label + Copy (flips to "Copied") in a header bar, code scrolls sideways.
struct CodeBlock: View {
    let text: String, lang: String
    @State private var copied = false
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text(lang.isEmpty ? "code" : lang).font(.caption2.monospaced()).foregroundStyle(.secondary)
                Spacer()
                Button {
                    UIPasteboard.general.string = text; UIImpactFeedbackGenerator(style: .light).impactOccurred()
                    copied = true
                    Task { try? await Task.sleep(for: .seconds(1.5)); copied = false }
                } label: { Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc").font(.caption) }
                .buttonStyle(.plain).foregroundStyle(.secondary)
            }
            .padding(.horizontal, 10).padding(.vertical, 6).background(Color(.tertiarySystemFill))
            ScrollView(.horizontal) { Text(text).font(.caption.monospaced()).textSelection(.enabled).padding(10) }
        }
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color(.separator).opacity(0.5)))
    }
}

func mdInline(_ s: String) -> Text { Text((try? AttributedString(markdown: s, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(s)) }

/// A line that is only a list or quote mark (and spaces) after its images leave it. One `\s*` per side of the mark: two
/// next to each other were quadratic on a long run of spaces (security review 3).
func markOnly(_ s: String) -> Bool { s.range(of: #"^\s*(?:(?:[-*+>]|\d{1,9}[.)])\s*)?$"#, options: .regularExpression) != nil }

/// The reply of a Damon card whose images the Mac gives (`Client.replyImage`): the chat, the reply's seq and its images.
struct CardImages: Equatable { let sid: String, seq: Int, all: [ReplyImage] }

/// One prose line. In a Damon card (`images`), its Markdown images show under the rest of the line (the line without them);
/// elsewhere Apple's Markdown shows their alt text, as before.
struct MdRow: View {
    let raw: String
    var images: CardImages? = nil
    var body: some View {
        let split = images == nil ? (rest: raw, images: [ReplyImage]()) : lineImages(raw)
        if let images, !split.images.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                // A line of only images (and a list or quote mark) shows no empty text row.
                if !markOnly(split.rest) { MdLineView(line: mdLine(split.rest)) }
                ForEach(Array(split.images.enumerated()), id: \.offset) { _, i in ReplyImageView(src: images, image: i) }
            }
        } else { MdLineView(line: mdLine(raw)) }
    }
}

/// An image of a Damon reply: the Mac's picture (tap: full screen), or its alt text while it loads and when the Mac
/// refuses it (only files that the reply names, inside the Damon folder, no Gizli or hidden name; see `reply-image`). A
/// web image stays its alt text: the phone asks no other server.
struct ReplyImageView: View {
    @EnvironmentObject var c: Client
    let src: CardImages, image: ReplyImage
    @State private var img: UIImage?
    @State private var full = false
    var body: some View {
        Group {
            if let img {
                Image(uiImage: img).resizable().scaledToFit().frame(maxHeight: 320)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .onTapGesture { full = true }
                    .accessibilityLabel(image.alt.isEmpty ? Text("Image") : Text(verbatim: image.alt)).accessibilityAddTraits(.isButton)
            } else if !image.alt.isEmpty { Text(verbatim: image.alt).italic().foregroundStyle(.secondary) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task(id: "\(src.sid)|\(src.seq)|\(image.dest)") {
            img = nil
            guard let i = src.all.firstIndex(of: image), image.dest.range(of: #"^[A-Za-z][A-Za-z\d+.-]*:"#, options: .regularExpression) == nil else { return }
            img = await c.replyImage(src.sid, seq: src.seq, index: i)
        }
        .fullScreenCover(isPresented: $full) { if let img { ImageViewer(img: img) { full = false } } }
    }
}

/// GitHub-style table: first row is the header; short rows are padded with empty cells.
struct MdTable: View {
    let rows: [[String]]
    var body: some View {
        if let head = rows.first {
            let w = rows.map(\.count).max() ?? head.count
            ScrollView(.horizontal) {
                Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 6) {
                    ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                        GridRow {
                            ForEach(0..<w, id: \.self) { j in
                                mdInline(j < r.count ? r[j] : "").font(i == 0 ? .footnote.weight(.semibold) : .footnote)
                            }
                        }
                        if i == 0 && rows.count > 1 { Divider() }
                    }
                }
            }
            .padding(10).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color(.separator).opacity(0.5)))
        }
    }
}

struct MdLineView: View {
    let line: MdLine
    func inline(_ s: String) -> Text { mdInline(s) }
    var body: some View {
        switch line {
        case .heading(let n, let s): inline(s).font(n == 1 ? .title3.bold() : n == 2 ? .headline : .subheadline.bold()).padding(.top, 4).accessibilityAddTraits(.isHeader)
        case .bullet(let i, let s): HStack(alignment: .firstTextBaseline, spacing: 8) { Text(i == 0 ? "•" : "◦").foregroundStyle(.secondary); inline(s) }.padding(.leading, CGFloat(i) * 16)
        case .number(let i, let n, let s): HStack(alignment: .firstTextBaseline, spacing: 6) { Text("\(n).").monospacedDigit().foregroundStyle(.secondary); inline(s) }.padding(.leading, CGFloat(i) * 16)
        case .quote(let s): inline(s).foregroundStyle(.secondary).padding(.leading, 10).overlay(alignment: .leading) { Capsule().fill(Color(.separator)).frame(width: 3) }
        case .rule: Divider().padding(.vertical, 4)
        case .blank: Color.clear.frame(height: 2)
        case .text(let s): inline(s)
        }
    }
}

struct ModelMenu: View {
    @EnvironmentObject var c: Client
    var body: some View {
        Menu {
            ForEach(c.catalog) { g in
                Section(g.name) {
                    ForEach(g.models) { m in
                        if m.efforts.isEmpty { Button { c.run { try await c.selectModel(g.id, m.id, nil) } } label: { pick(m.name, modelMatches(c.shownModel, m.id)) } }
                        else {
                            Menu { ForEach(m.efforts, id: \.self) { e in Button { c.run { try await c.selectModel(g.id, m.id, e) } } label: { pick(e, modelMatches(c.shownModel, m.id, e)) } } }
                            label: { pick(m.name, modelMatches(c.shownModel, m.id)) }
                        }
                    }
                }
            }
            if c.catalog.isEmpty { Text("Loading models…") }
        } label: {
            // maxWidth keeps a long model name from squeezing the preset chip and buttons on small phones
            HStack(spacing: 3) { Text(c.shownModel ?? String(localized: "Model")).lineLimit(1).truncationMode(.middle).frame(maxWidth: 150); Image(systemName: "chevron.down").imageScale(.small) }
                .font(.footnote.weight(.medium)).foregroundStyle(.secondary)
                .padding(.horizontal, 10).frame(height: 32).background(Color(.tertiarySystemFill), in: Capsule())
        }
        .accessibilityLabel(Text("Model"))
        .onAppear { if c.catalog.isEmpty { c.run(waits: false) { try await c.loadCatalog() } } }
    }
    @ViewBuilder func pick(_ t: String, _ on: Bool) -> some View { if on { Label(t, systemImage: "checkmark") } else { Text(t) } }
}

/// Codex-style permission chip next to the model; risky levels still go through a confirm.
struct PermMenu: View {
    @EnvironmentObject var c: Client
    @State private var risky: Preset?
    var body: some View {
        let cur = c.currentSess?.permission
        Menu {
            ForEach(c.perms) { p in
                Button { if ["danger-full-access", "auto"].contains(p.id) { risky = p } else { c.run { try await c.selectPermission(p.id) } } } label: {
                    if cur == p.id { Label(p.name, systemImage: "checkmark") } else { Text(p.name) }
                }
            }
            if c.perms.isEmpty { Text("Loading…") }
        } label: {
            Image(systemName: cur == "danger-full-access" ? "exclamationmark.shield" : cur == "auto" ? "checkmark.shield" : cur == "read-only" ? "lock.shield" : "shield")
                .font(.footnote.weight(.medium)).foregroundStyle(cur == "danger-full-access" ? Color.orange : Color.secondary)
                .frame(width: 32, height: 32).background(Color(.tertiarySystemFill), in: Circle())
        }
        .accessibilityLabel(Text("Permissions"))
        .accessibilityValue(Text(c.perms.first { $0.id == cur }?.name ?? ""))
        .confirmationDialog(Text("Give the agent \(risky?.name ?? "")?"), isPresented: Binding(get: { risky != nil }, set: { if !$0 { risky = nil } }), titleVisibility: .visible, presenting: risky) { p in
            Button("Allow", role: .destructive) { c.run { try await c.selectPermission(p.id) } }
        } message: { p in Text(p.id == "auto" ? "Actions run after an automatic safety review instead of asking you. Experimental." : "It can change files and run commands anywhere on your Mac without asking.") }
        .onAppear { if c.perms.isEmpty { Task { await c.loadPresets() } } }
    }
}

// MARK: - Sessions

/// Agent preset chip; only appears when the chat runs a non-default preset (e.g. PTC), so the default composer stays clean.
struct PresetMenu: View {
    @EnvironmentObject var c: Client
    var body: some View {
        let cur = c.currentSess?.preset
        if let p = customPreset(cur, c.presets) {
            Menu {
                ForEach(c.presets) { q in
                    Button { c.run { try await c.selectPreset(q.id) } } label: {
                        if cur == q.id { Label(q.name, systemImage: "checkmark") } else { Text(q.name) }
                    }.disabled(q.broken)
                }
            } label: {
                Text(p.name).lineLimit(1).frame(maxWidth: 90)
                    .font(.footnote.weight(.medium)).foregroundStyle(.secondary)
                    .padding(.horizontal, 10).frame(height: 32).background(Color(.tertiarySystemFill), in: Capsule())
            }
            .accessibilityLabel(Text("Agent preset"))
            .accessibilityValue(Text(p.name))
        }
    }
}

struct SessionsView: View {
    @EnvironmentObject var c: Client
    @State private var query = ""
    @State private var hits: [Hit] = []
    @State private var searching = false
    @AppStorage("foldToggles") private var folds = ""
    // @AppStorage writes land outside the withAnimation transaction, so List rows snapped instead of sliding; animate a @State mirror
    @State private var shownFolds = ""
    @State private var creating = false
    @State private var renaming: Sess?
    @AppStorage("sessionProject") private var project = ""
    /// The searchable project filter (the menu lists every project otherwise).
    @State private var pickingProject = false
    @State private var newTitle = ""
    @State private var deleting: Sess?
    var body: some View {
        // Once per render: the groups, the running chats and the waiting chats are read by every row, header and button.
        let groups = c.state == .connected && query.isEmpty ? c.sessionGroups(project: project.isEmpty ? nil : project) : []
        let busy = runningIds(c.sessions), waiting = c.waitingChats
        let next = c.state == .connected ? c.nextWaiting() : []
        NavigationStack(path: $c.path) {
            List {
                // in-list so it scrolls away with the content instead of pinning under the large title
                // offline: the centered OfflineView says it; a banner on top would repeat it
                if c.state == .connected || c.state == .connecting { Section { ConnBanner().listRowInsets(EdgeInsets()).listRowBackground(Color.clear) } }
                if c.state != .connected {
                    // sessions need a live link: no cached rows, the overlay explains and offers Tailscale
                } else if query.isEmpty {
                    // offset id: two DSH workspaces may share a title
                    ForEach(Array(groups.enumerated()), id: \.offset) { _, g in
                        // accordion like the desktop sidebar; Archived starts folded; a folded group shows no chats, as on the desktop
                        let folded = groupFolded(shownFolds, g.title)
                        Section {
                            // List's own row insert animation; a custom .move transition made rows pop in on expand
                            ForEach(folded ? [] : g.items) { s in sessionRow(s, busy: busy, waiting: waiting) }
                        } header: {
                            HStack(spacing: 4) {
                                Button {
                                    withAnimation(.snappy(duration: 0.3)) { shownFolds = toggledFold(shownFolds, g.title) }
                                    folds = shownFolds
                                } label: {
                                    HStack {
                                        Label("\(g.title) (\(g.items.count))", systemImage: groupIcon(g.title))
                                        Spacer()
                                        // Project status (Composer Plus): a folded project still says that a chat works or waits
                                        if let m = projectMark(g.items, busy: busy, waiting: waiting, finished: c.finished) { ProjectMarkView(mark: m) }
                                        Image(systemName: "chevron.right").rotationEffect(.degrees(folded ? 0 : 90))
                                    }
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityValue(folded ? "Collapsed" : "Expanded")
                                .accessibilityHint(folded ? "Shows this group's sessions" : "Hides this group's sessions")
                                // the taller "…" starts higher: without this, VoiceOver reads it before the project name
                                .accessibilitySortPriority(1)
                                // A press and hold on a List section header only folds it (iOS 26 simulator and an
                                // iPhone 13 on iOS 27), so a .contextMenu here never opens: the actions are on "…".
                                // 44 × 44 pt: Apple's smallest touch target; the negative padding keeps the header's height.
                                if g.path != nil {
                                    Menu { projectActions(g) } label: {
                                        Image(systemName: "ellipsis").frame(width: 44, height: 44).contentShape(Rectangle())
                                    }
                                    .padding(.vertical, -8)
                                    .accessibilityLabel("Project actions")
                                }
                            }
                            .foregroundStyle(.secondary)
                        }
                    }
                } else {
                    let titles = c.titleMatches(query, project: project.isEmpty ? nil : project)
                    let ids = Set(titles.map(\.id))
                    let only = c.workspaces.first { $0.id == project }
                    let content = hits.filter { !ids.contains($0.session) && (only?.sessions.contains($0.session) ?? true) }
                    if !titles.isEmpty { Section("Titles") { ForEach(titles) { s in sessionRow(s, busy: busy, waiting: waiting) } } }
                    Section {
                        ForEach(content) { h in
                            Button { open(h.session) } label: { VStack(alignment: .leading) { Text(c.title(h.session)).foregroundStyle(.primary).lineLimit(1); Text(h.snippet).font(.caption).foregroundStyle(.secondary).lineLimit(2) } }
                        }
                        if searching { HStack { ProgressView(); Text("Searching messages…").foregroundStyle(.secondary) } }
                    } header: { if !content.isEmpty { Text("Messages") } }
                    if !searching && titles.isEmpty && content.isEmpty {
                        ContentUnavailableView.search(text: query).listRowBackground(Color.clear)
                    }
                }
            }
            .overlay { if query.isEmpty || c.state != .connected {
                switch sessionsPlaceholder(loaded: c.sessionsLoaded, count: c.sessions.count, state: c.state) {
                case .offline: OfflineView()
                case .empty: ContentUnavailableView { Label("No sessions", systemImage: "tray") } actions: { Button("New session") { creating = true }.buttonStyle(.borderedProminent) }
                case .loading: ProgressView(c.state == .connected ? "Loading sessions…" : "Connecting to your Mac…")
                case .none: EmptyView()
                }
            } }
            .searchable(text: $query, prompt: "Search sessions")
            .onChange(of: folds, initial: true) { _, v in if v != shownFolds { shownFolds = v } }
            .task(id: query) {
                hits = []
                let q = query.trimmingCharacters(in: .whitespaces)
                guard !q.isEmpty else { searching = false; return }
                searching = true
                try? await Task.sleep(for: .milliseconds(350)) // debounce; a newer keystroke cancels this task
                guard !Task.isCancelled else { return }
                let r = try? await c.search(q)
                guard !Task.isCancelled else { return }
                hits = r ?? []; searching = false
            }
            .refreshable { try? await c.loadSessions() }
            .navigationTitle("Sessions")
            .navigationDestination(for: String.self) { _ in ConversationView() }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { MacPicker() }
                // Next waiting chat (Composer Plus): only while another chat waits for you; the dot has the next one's color.
                if let first = next.first {
                    ToolbarItem(placement: .topBarTrailing) {
                        let n = next.count
                        Button { c.openNextWaiting() } label: {
                            HStack(spacing: 4) {
                                Circle().fill(first.done ? Color.green : Color.orange).frame(width: 8, height: 8)
                                Text(verbatim: "\(n)").font(.subheadline.monospacedDigit())
                            }
                        }
                        .accessibilityLabel(Text("Next waiting chat (\(n))"))
                    }
                }
                // Collapse all projects (Composer Plus): in view only while a project is open, as on the desktop
                if c.state == .connected && query.isEmpty && !openProjects(groups, folds: shownFolds).isEmpty {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button { collapseAll() } label: { Image(systemName: "rectangle.compress.vertical") }
                            .accessibilityLabel("Collapse all projects")
                    }
                }
                if c.state == .connected {
                    ToolbarItem(placement: .topBarTrailing) {
                        let active = c.workspaces.first { $0.id == project }
                        Menu {
                            if !c.workspaces.isEmpty {
                                Button { pickingProject = true } label: {
                                    Label(active?.title ?? String(localized: "All projects"), systemImage: "folder")
                                }
                            }
                            // dsh's Group by (this iPhone only)
                            Picker("Group by", selection: $c.oneList) {
                                Label("By project", systemImage: "folder").tag(false)
                                Label("In one list", systemImage: "list.bullet").tag(true)
                            }
                            // Composer Plus view options (this iPhone only)
                            Toggle("Active in the last 2 hours", isOn: $c.recentOnly)
                            Toggle("Order by status", isOn: $c.byStatus)
                        } label: { Image(systemName: active == nil && !c.recentOnly && !c.byStatus && !c.oneList ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill") }
                        .accessibilityLabel("Filter sessions")
                        .accessibilityValue(Text(active?.title ?? String(localized: "All projects")))
                    }
                }
                ToolbarItem(placement: .topBarTrailing) { Button { creating = true } label: { Image(systemName: "square.and.pencil") }.accessibilityLabel("New session") }
            }
            .sheet(isPresented: $creating) { NewSessionSheet() }
            .sheet(isPresented: $pickingProject) { ProjectFilterSheet(projects: c.workspaces, project: $project) }
            .alert("Rename session", isPresented: Binding(get: { renaming != nil }, set: { if !$0 { renaming = nil } })) {
                TextField("Title", text: $newTitle)
                Button("Save") { if let s = renaming { let t = newTitle; c.run { try await c.rename(s.id, t) } } }
                    .disabled(cleanTitle(newTitle) == nil)
                Button("Cancel", role: .cancel) {}
            }
            .confirmationDialog("Delete this chat?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }), titleVisibility: .visible, presenting: deleting) { s in
                Button("Delete", role: .destructive) { c.run { try await c.deleteChat(s.id) } }
            } message: { s in Text("“\(s.title)” stops and its saved history, with its subagent chats, moves to the Trash on your Mac. To get it back, put the folder back and restart DSH.") }
        }
    }
    /// Collapse all projects (Composer Plus): every open project group folds; Pinned and Archived keep their state.
    private func collapseAll() {
        var f = shownFolds
        for title in openProjects(c.sessionGroups(project: project.isEmpty ? nil : project), folds: f) { f = toggledFold(f, title) }
        withAnimation(.snappy(duration: 0.3)) { shownFolds = f }
        folds = f
    }
    /// A project's actions: Copy path and Composer Plus Mark all as read (every chat of the project, also a pinned one).
    @ViewBuilder func projectActions(_ g: (title: String, items: [Sess], path: String?)) -> some View {
        if let path = g.path {
            Button { UIPasteboard.general.string = path } label: { Label("Copy path", systemImage: "doc.on.doc") }
            let ids = c.workspaces.first { $0.path == path && $0.title == g.title }?.sessions ?? g.items.map(\.id)
            let unread = unreadIn(ids, finished: c.finished)
            if c.plus.contains("unread"), !unread.isEmpty {
                Button { c.run { try await c.markAllRead(unread) } } label: { Label("Mark all as read", systemImage: "checkmark.circle") }
            }
        }
    }

    func sessionRow(_ s: Sess, busy: Set<String>, waiting: Set<String>) -> some View {
        Button { open(s.id) } label: { row(s, running: busy.contains(s.id), waiting: waiting.contains(s.id)) }
            .swipeActions(edge: .leading) { Button { c.run { try await c.togglePin(s.id) } } label: { Label(pinLabel(s), systemImage: "pin") }.tint(.orange) }
            .swipeActions {
                Button { c.run { try await c.toggleArchive(s.id) } } label: { Label(archiveLabel(s), systemImage: "archivebox") }.tint(.gray)
                Button { renaming = s; newTitle = s.title } label: { Label("Rename", systemImage: "pencil") }.tint(.blue)
            }
            .contextMenu {
                Button { c.run { try await c.togglePin(s.id) } } label: { Label(pinLabel(s), systemImage: "pin") }
                Button { renaming = s; newTitle = s.title } label: { Label("Rename", systemImage: "pencil") }
                Button { c.run { try await c.fork(s.id) } } label: { Label("Fork", systemImage: "arrow.triangle.branch") }
                if !s.cwd.isEmpty { Button { c.run { try await c.create(cwd: s.cwd) } } label: { Label("New session in this folder", systemImage: "plus.bubble") } }
                Button { c.run { try await c.toggleArchive(s.id) } } label: { Label(archiveLabel(s), systemImage: "archivebox") }
                Button { UIPasteboard.general.string = sessionLink(s.id) } label: { Label("Copy session link", systemImage: "link") }
                if c.plus.contains("delete-chat") { Button(role: .destructive) { deleting = s } label: { Label("Delete…", systemImage: "trash") } }
            }
    }
    func row(_ s: Sess, running: Bool, waiting: Bool) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    if c.pinned.contains(s.id) { Image(systemName: "pin.fill").font(.caption2).foregroundStyle(.orange) }
                    // Color.primary: in a Button, .primary is the blue tint and every chat looks like a link
                    Text(s.title).foregroundStyle(Color.primary).lineLimit(1)
                    // Branch badge (Composer Plus): the git branch of the chat's folder at its last turn, in "In one list" only.
                    if let b = rowBranch(c.branches, s.id, oneList: c.oneList) {
                        Text(b).font(.caption2.monospaced()).lineLimit(1).truncationMode(.middle).frame(maxWidth: 110, alignment: .leading)
                            .padding(.horizontal, 5).padding(.vertical, 1).background(.quaternary, in: RoundedRectangle(cornerRadius: 4))
                            .foregroundStyle(Color.secondary).accessibilityLabel(Text("Git branch at the last turn: \(b)"))
                    }
                }
                HStack(spacing: 0) {
                    Text([s.model, (s.cwd as NSString).lastPathComponent].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                    if let d = s.updated { Text(" · ") + Text(d, format: .relative(presentation: .named, unitsStyle: .abbreviated)) }
                }
                .font(.caption).foregroundStyle(Color.secondary).lineLimit(1)
            }
            Spacer()
            // No goal mark here (owner's choice): at this size it read as a blue unread dot. The chat's goal bar shows the goal.
            if waiting { Image(systemName: "hand.raised.fill").foregroundStyle(.orange).accessibilityLabel("Waiting for you") }
            // DSH desktop's marks: a turning ring while it runs (also while a subagent runs), green when it finished
            if running { RunningSpinner().accessibilityLabel("Running") }
            else if c.finished.contains(s.id) { Circle().fill(.green).frame(width: 8, height: 8).accessibilityLabel("Finished") }
        }
    }
    func pinLabel(_ s: Sess) -> String { c.pinned.contains(s.id) ? String(localized: "Unpin") : String(localized: "Pin") }
    func archiveLabel(_ s: Sess) -> String { c.archived.contains(s.id) ? String(localized: "Unarchive") : String(localized: "Archive") }
    func open(_ id: String) { c.open(id) }
}

/// The project filter of Sessions as a searchable list (the menu itself cannot hold a search field, and there can be
/// many projects). A row picks one project, the first row goes back to all.
struct ProjectFilterSheet: View {
    let projects: [Workspace]
    @Binding var project: String
    @Environment(\.dismiss) private var dismiss
    @State private var q = ""
    var body: some View {
        let shown = pickerProjects(projects, query: q) // A–Z, as in Composer Plus on the Mac
        NavigationStack {
            List {
                Button { project = ""; dismiss() } label: {
                    HStack { Label("All projects", systemImage: "tray.full"); Spacer(); if project.isEmpty { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) } }
                        .foregroundStyle(.primary)
                }
                Section {
                    ForEach(shown) { w in
                        Button { project = w.id; dismiss() } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(verbatim: w.title)
                                    Text(verbatim: w.path).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                                }
                                Spacer()
                                if project == w.id { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
                            }.contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                } header: { Text("Projects") }
                if shown.isEmpty { ContentUnavailableView.search(text: q) }
            }
            .searchable(text: $q, prompt: "Search projects")
            .navigationTitle("Project").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}

/// Pick a DSH project (workspace), a folder of a past session, or type a path. Search filters both lists.
struct NewSessionSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) var dismiss
    @AppStorage("sessionProject") private var filter = ""
    @State private var custom = ""
    @State private var q = ""
    // Extra folders: cwds of all sessions (session/list is unpaged), minus the DSH projects already listed.
    var folders: [String] { recentFolders(c.sessions, excluding: Set(c.workspaces.map(\.path))).filter { searchHit(q, $0) } }
    var projects: [Workspace] { pickerProjects(c.workspaces, query: q) } // A–Z, as in Composer Plus on the Mac
    var body: some View {
        NavigationStack {
            List {
                if q.isEmpty {
                    Section {
                        Button { dismiss(); c.run { try await c.createQuick() } } label: { row(Text("Quick chat"), Text("Default workspace (Mac settings)"), "bubble.left") }
                    }
                }
                if !projects.isEmpty {
                    Section("Projects") {
                        ForEach(projects) { w in
                            Button { create(w.path, w.id) } label: { row(Text(verbatim: w.title), Text(verbatim: w.path), "folder.fill", checked: w.id == filter) }
                        }
                    }
                }
                if !folders.isEmpty {
                    Section("Recent folders") {
                        ForEach(folders, id: \.self) { p in
                            Button { create(p) } label: { row(Text(verbatim: (p as NSString).lastPathComponent), Text(verbatim: p), "clock") }
                        }
                    }
                }
                if !q.isEmpty && projects.isEmpty && folders.isEmpty {
                    ContentUnavailableView.search(text: q)
                }
                Section {
                    TextField("/Users/…/project", text: $custom).font(.body.monospaced())
                        .autocorrectionDisabled().textInputAutocapitalization(.never).keyboardType(.URL).submitLabel(.go)
                        .onSubmit { if let p = macPath(custom) { create(p) } }
                    Button { if let p = macPath(custom) { create(p) } } label: { Label("Start session here", systemImage: "arrow.right.circle.fill") }
                        .disabled(macPath(custom) == nil)
                } header: { Text("Other folder on Mac") } footer: {
                    if !custom.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && macPath(custom) == nil {
                        Text("Path must start with / or ~").foregroundStyle(.red)
                    } else { Text("Absolute path of a folder on your Mac") }
                }
            }
            .searchable(text: $q, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search projects and folders")
            .onSubmit(of: .search) { // Return picks the first match, as on the Mac
                if !q.trimmingCharacters(in: .whitespaces).isEmpty, let w = projects.first { create(w.path, w.id) }
            }
            .navigationTitle("New session").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
    // Text params: literals localize, paths/titles stay verbatim.
    func row(_ title: Text, _ sub: Text, _ icon: String, checked: Bool = false) -> some View {
        Label {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    title.foregroundStyle(.primary).lineLimit(1)
                    sub.font(.caption).foregroundStyle(.secondary).lineLimit(1).truncationMode(.head)
                }
                Spacer()
                if checked { Image(systemName: "checkmark").foregroundStyle(.tint).accessibilityLabel("Current filter") }
            }
        } icon: { Image(systemName: icon).foregroundStyle(.tint) }
    }
    func create(_ cwd: String?, _ workspace: String? = nil) {
        dismiss(); c.run { try await c.create(cwd: cwd, workspaceId: workspace) }
    }
}

// MARK: - Assistant

/// The Assistant tab, in the slot of the old Agents tab; Tether opens on it. It asks the Mac for its one assistant chat
/// (`openAssistant`: `GET /plus/assistant`, the route of the desktop's Assistant row, which makes the chat when there is
/// none) and opens it on the Sessions stack, so one chat view serves every chat. The chat has no Back: Main menu (☰) leads
/// The middle tab when the Mac's Assistant is off: a quick chat in the Mac's default workspace, instead of the
/// Assistant's "switch it on" screen (Furkan, 2026-12-07). The chat opens in Sessions when it starts.
struct QuickChatTab: View {
    @EnvironmentObject var c: Client
    @State private var text = ""
    @FocusState private var focused: Bool
    private var canStart: Bool { c.state == .connected && !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                TextField("Message", text: $text, axis: .vertical).lineLimit(3...8).focused($focused)
                    .padding(10).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Text("Default workspace (Mac settings)").font(.footnote).foregroundStyle(.secondary)
                Button {
                    let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !t.isEmpty else { return }
                    c.run {
                        try await c.createQuick()
                        try await c.prompt(t, images: [])
                        text = ""
                    }
                } label: { Label("Start new chat", systemImage: "arrow.up.circle.fill").frame(maxWidth: .infinity) }
                    .buttonStyle(.borderedProminent).disabled(!canStart)
                Spacer()
            }
            .padding(16)
            .navigationTitle("Quick chat")
            .toolbar { ToolbarItem(placement: .topBarLeading) { MacPicker() } }
        }
        .onAppear { focused = true }
    }
}

/// The Assistant tab: opens the one assistant chat and shows it. The chat has no Back in Damon: Main menu goes
/// to Sessions, and the Mac switch opens the other Mac's Damon chat (`openDamon`); this tab opens the assistant again. It says why when the Mac is not connected or its Assistant is off.
struct AssistantTab: View {
    @EnvironmentObject var c: Client
    /// Why the last open failed (for example, the Assistant is off on the Mac); Try again asks again.
    @State private var failed: String?
    var body: some View {
        // `plusKnown`: the Mac on screen gave its routes (until then, a missing route does not mean "no Assistant").
        let ready = c.state == .connected && c.plusKnown
        NavigationStack {
            Group {
                if c.state == .off || c.state == .reconnecting { OfflineView() }
                else if !ready || (failed == nil && c.plus.contains("assistant")) { ProgressView(ready ? "Opening \(assistantName)…" : "Connecting to your Mac…") }
                else {
                    ContentUnavailableView {
                        Label(assistantName, systemImage: "sparkles")
                    } description: {
                        // No route: an older Composer Plus on the Mac.
                        Text(failed ?? String(localized: "Update Composer Plus on your Mac and switch on Assistant in Settings → Composer Plus."))
                    } actions: {
                        if c.plus.contains("assistant") { Button("Try again") { open() }.buttonStyle(.borderedProminent) }
                    }
                }
            }
            .navigationTitle(assistantName)
            .toolbar { ToolbarItem(placement: .topBarLeading) { MacPicker(damon: true) } }
        }
        // Each time the tab shows, and when the Mac connects while it shows.
        .task(id: ready && c.plus.contains("assistant")) { open() }
        // Connected, but the Mac's /me did not answer: ask again, else one failed /me keeps the spinner until the next connection.
        .task(id: c.state == .connected && !c.plusKnown) {
            while c.state == .connected, !c.plusKnown {
                try? await Task.sleep(for: .seconds(5))
                guard !Task.isCancelled, c.state == .connected, !c.plusKnown else { return }
                await c.refreshMe()
            }
        }
    }
    private func open() {
        guard c.tab == .assistant, c.state == .connected, c.plus.contains("assistant") else { return }
        failed = nil
        // The tab shows its own "Opening Damon…" spinner: no second "Waiting for your Mac…" pill at the top (Furkan, 2026-12-07).
        c.run(waits: false) {
            do { try await c.openAssistant() } catch is CancellationError {} catch { failed = userText(error) }
        }
    }
}

// MARK: - Settings

struct SettingsView: View {
    @EnvironmentObject var c: Client
    @EnvironmentObject var lock: AppLock
    @State private var host = ""
    @State private var port = ""
    @State private var confirmUnpair = false
    @State private var showConnection = false
    @State private var showThisPhone = false
    @State private var removing: Pairing?
    @State private var lockKind = AppLock.kind
    @State private var reportingIssue = false
    /// "Face ID", "Touch ID" or the passcode: what this iPhone asks for.
    private var lockName: String { lockKind == .faceID ? "Face ID" : lockKind == .touchID ? "Touch ID" : String(localized: "the passcode") }
    /// A time picker for a notification hour that Client keeps as minutes after midnight.
    private func hours(_ k: ReferenceWritableKeyPath<Client, Int>) -> Binding<Date> {
        Binding(get: { Calendar.current.date(bySettingHour: c[keyPath: k] / 60, minute: c[keyPath: k] % 60, second: 0, of: .now) ?? .now },
                set: { let t = Calendar.current.dateComponents([.hour, .minute], from: $0); c[keyPath: k] = (t.hour ?? 0) * 60 + (t.minute ?? 0) })
    }
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    ForEach(c.pairings) { p in
                        // Two styled buttons: in a Form row, default-style buttons would all fire on one tap.
                        HStack {
                            Button { c.switchMac(p.fp) } label: {
                                HStack {
                                    Label {
                                        VStack(alignment: .leading) {
                                            Text(p.title).foregroundStyle(.primary)
                                            // with the user's own name, the Mac's name stays visible under it
                                            Text(verbatim: [p.label == nil ? nil : p.mac, p.host].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary)
                                        }
                                    } icon: { Image(systemName: "laptopcomputer").foregroundStyle(.tint) }
                                    Spacer()
                                    if p.fp == c.activeFp { Image(systemName: "checkmark").foregroundStyle(Color.accentColor).accessibilityLabel("On screen") }
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            Button { c.renamingMac = p } label: { Image(systemName: "pencil").padding(.leading, 8) }
                                .buttonStyle(.borderless).accessibilityLabel(Text("Rename \(p.title)"))
                        }
                        .swipeActions {
                            Button(role: .destructive) { removing = p } label: { Label("Unpair", systemImage: "trash") }
                            Button { c.renamingMac = p } label: { Label("Rename", systemImage: "pencil") }.tint(.blue)
                        }
                        .contextMenu {
                            Button { c.renamingMac = p } label: { Label("Rename", systemImage: "pencil") }
                            Button(role: .destructive) { removing = p } label: { Label("Unpair", systemImage: "trash") }
                        }
                    }
                    Button { c.addingMac = true } label: { Label("Add a Mac…", systemImage: "plus") }
                } header: { Text("Macs") } footer: { Text("Pair as many Macs as you like. Only the Mac on screen is connected; switch with the name at the top left (with two Macs, one tap switches). To give a Mac your own name, tap the pencil, or press and hold the name at the top left.") }
                Section {
                    DisclosureGroup(isExpanded: $showConnection) {
                        LabeledContent("Status") { HStack { ConnBadge(); Text(LocalizedStringKey(c.state.rawValue)) } }
                        LabeledContent("DSH on Mac", value: c.upstream.isEmpty ? "—" : c.upstreamText ?? String(localized: "Running"))
                        if let p = c.pairing {
                            LabeledContent("Local network", value: "\(p.host):\(p.port)").textSelection(.enabled)
                            LabeledContent("Tailscale", value: p.ts.map { "\($0):\(p.port)" } ?? "—").textSelection(.enabled)
                            LabeledContent("Route", value: c.route == .lan ? String(localized: "Local network") : c.route == .tailscale ? "Tailscale" : "—")
                            if c.state != .connected, let f = c.lastFail { Text(f).font(.caption).foregroundStyle(.secondary).textSelection(.enabled) }
                            LabeledContent("Certificate", value: String(p.fp.prefix(16)) + "…").font(.caption.monospaced())
                        }
                        Button("Reconnect") { c.reconnect() }
                    } label: { Label("Connection", systemImage: "network") }
                }
                if c.pairing != nil {
                    Section {
                        // "Not checked yet", not "Not added": Tether cannot see the user's shortcuts, only a run from here.
                        LabeledContent("Shortcut", value: c.tsReady ? String(localized: "Ready") : c.tsError != nil ? String(localized: "Didn't run") : String(localized: "Not checked yet"))
                        if let e = c.tsError { Text(e).font(.caption).foregroundStyle(.secondary).textSelection(.enabled) }
                        if !c.tsReady { TailscaleShortcutLink() }
                        Button(c.tsReady ? LocalizedStringKey("Connect Tailscale now") : "Check the shortcut") { c.openTailscale() }
                        Toggle("Run the shortcut when the Mac is unreachable", isOn: $c.tsAuto).disabled(!c.tsReady)
                    } header: { Text("Tailscale") } footer: {
                        Text("iOS doesn't let apps see your shortcuts, so Tether can't tell that you added it. Tap Check the shortcut once: the shortcut runs, comes back to Tether, and this shows Ready. Its name must be exactly Tether Tailscale.\n\nSilent, no app switching: in Shortcuts › Automation › + › App › Tether › Is Opened › Run Immediately, add Tailscale › Connect. Tailscale connects in the background with just a banner, and Tether reconnects the moment the tunnel is up. Or turn on VPN On Demand in Tailscale's settings. The toggle above opens the Shortcuts app instead, so leave it off with an automation.")
                    }
                }
                Section {
                    TextField("IP or Tailscale address", text: $host).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    TextField("Port", text: $port).keyboardType(.numberPad)
                    Button("Use this address") {
                        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
                        // accept "100.x.y.z:19390" pasted into the address field too
                        let parts = host.trimmingCharacters(in: .whitespaces).lowercased().split(separator: ":", maxSplits: 1).map(String.init)
                        c.setAddress(parts.first ?? "", Int(parts.count > 1 ? parts[1] : port))
                    }.disabled(host.isEmpty)
                } header: { Text("Manual address") } footer: { Text("Only needed if the Mac's IP changed and Bonjour cannot find it. A LAN address or the Mac's Tailscale address (100.x or *.ts.net). The pinned certificate is still required.") }
                Section {
                    // Off by default. Turning it on asks iOS for the permission first; a refusal keeps it off.
                    Toggle("Send notifications", isOn: Binding(get: { c.notifyOn }, set: { v in Task { await c.setNotify(v) } }))
                        .disabled(c.notifyAsking)
                    if c.notifyOn {
                        // Shown while this Mac has a Damon chat (the gateway's Damon filter needs it).
                        if c.botId != nil { Toggle("Notifications only from Damon", isOn: $c.notifyDamonOnly) }
                        // Reminders come from Damon's chat only.
                        if c.botId != nil { Toggle("Reminders", isOn: $c.notifyReminders) }
                        Toggle("Only between these hours", isOn: $c.notifyHours)
                        if c.notifyHours {
                            DatePicker("From", selection: hours(\.notifyFrom), displayedComponents: .hourAndMinute)
                            DatePicker("To", selection: hours(\.notifyTo), displayedComponents: .hourAndMinute)
                        }
                    }
                } header: { Text("Notifications") } footer: {
                    VStack(alignment: .leading, spacing: 6) {
                        // the switch and the hours belong to the Mac on screen (the checkmark in Macs)
                        if let p = c.pairing { Text("These settings are for \(p.title) only. Each Mac has its own; a new Mac starts with them off.") }
                        Text(c.notifyDenied
                             ? "iOS does not allow notifications from Tether. Allow them in iOS Settings › Notifications › Tether, then turn this on again."
                             : c.pushOn
                             ? "Tether tells you when a turn finished, when a chat waits for an approval or a question, and when a chat has an error. The Mac sends them through Apple's push service, so they come also while Tether is closed. The Mac must be awake with DSH open."
                             : "Tether tells you when a turn finished, when a chat waits for an approval or a question, and when another chat has an error. It can do this only while it keeps its connection: while it is open and for a short time after you leave it.")
                        // The Mac can push, but this iPhone gets none: say why (no device token from iOS, or the Mac refused it).
                        if c.notifyOn, c.macPush, !c.pushOn, let e = c.pushError {
                            Text("Notifications while Tether is closed do not work on this iPhone: \(e)").foregroundStyle(.orange)
                        }
                        if c.notifyOn, c.botId != nil, c.notifyDamonOnly {
                            Text("Only Damon's replies, approvals, questions and errors come. Damon tells you when your other chats and tasks end, so each event gives one notification.")
                        }
                        if c.notifyOn, c.botId != nil {
                            Text("Reminders that you ask Damon for come with the title Reminder, their own sound and their own group. When this is off, they come as usual notifications.")
                        }
                        if c.notifyOn, c.notifyHours {
                            Text("Outside these hours, Tether sends no notifications. When To is before From, the hours go past midnight (for example 22:00 to 07:00). The same time for both means all day.")
                        }
                    }
                }
                Section {
                    // The switch shows the stored value; turning it on asks Face ID (or the passcode) first.
                    Toggle(lockKind == .faceID ? "Lock with Face ID" : lockKind == .touchID ? "Lock with Touch ID" : "Lock with passcode",
                           isOn: Binding(get: { lock.on }, set: { v in Task { await lock.setOn(v) } }))
                        .disabled(lock.asking || (!lock.on && !AppLock.available))
                    if let m = lock.message, !lock.locked { Text(m).font(.caption).foregroundStyle(.secondary) }
                } header: { Text("Privacy") } footer: {
                    Text(AppLock.available || lock.on
                         ? "Tether asks for \(lockName) when it opens and when you come back to it. Notification previews still show on the Lock Screen: turn them off in iOS Settings › Notifications › Tether."
                         : "Set a passcode on this iPhone to use the app lock.")
                }
                if c.plus.contains("assistant-status") {
                    Section {
                        Toggle("Assistant apart from chats", isOn: $c.assistantApart)
                        Toggle("Assistant messages only", isOn: $c.assistantMessagesOnly)
                    } header: { Text(verbatim: assistantName) } footer: { Text("Apart from chats: the assistant chat is not in the Sessions list (search still finds it); the \(assistantName) tab opens it and shows a badge while it waits for you or has a new reply. Messages only: in the assistant chat you see your messages, its replies and errors, without thinking and tool rows. These switches are for this iPhone.") }
                }
                if c.plus.contains("issue-report") {
                    Section {
                        Button { reportingIssue = true } label: { Label("Report a Composer Plus issue…", systemImage: "exclamationmark.bubble") }
                    } header: { Text("Composer Plus") } footer: { Text("Describe a bug or an idea in your own words. The AI on your Mac writes an English GitHub issue, and you check it before it opens.") }
                }
                if let p = c.pairing {
                    Section {
                        DisclosureGroup(isExpanded: $showThisPhone) {
                            LabeledContent("Name", value: p.name)
                            let exp = try? Date(p.expiresAt, strategy: .iso8601)
                            LabeledContent("Token expires") {
                                // Warn a week ahead so the user re-pairs at home instead of losing access while away.
                                Text(exp?.formatted(date: .abbreviated, time: .shortened) ?? p.expiresAt)
                                    .foregroundStyle(exp.map { $0.timeIntervalSinceNow < 7 * 86400 } == true ? .orange : .secondary)
                            }
                            LabeledContent("App version", value: Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "?")
                            Button("Unpair", role: .destructive) { confirmUnpair = true }
                        } label: { Label("This iPhone", systemImage: "iphone") }
                    }
                }
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { MacPicker() }
                // number pad has no return key, so give it a Done button
                ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) } }
            }
            .onAppear { if let p = c.pairing { host = p.host; port = "\(p.port)" } }
            .confirmationDialog(Text("Unpair from \(c.pairing?.title ?? "")?"), isPresented: $confirmUnpair, titleVisibility: .visible) {
                Button("Unpair", role: .destructive) { c.forget() }
            } message: { Text("The token is deleted from this iPhone. Also revoke it on the Mac to invalidate it there.") }
            .confirmationDialog(Text("Unpair from \(removing?.title ?? "")?"), isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible, presenting: removing) { p in
                Button("Unpair", role: .destructive) { c.forget(fp: p.fp) }
            } message: { _ in Text("The token is deleted from this iPhone. Also revoke it on the Mac to invalidate it there.") }
            .sheet(isPresented: $reportingIssue) { IssueReportSheet() }
        }
    }
}

// MARK: - Approvals and questions (waterfall prompts)

struct PromptSheet: View {
    @EnvironmentObject var c: Client
    let p: Prompt
    @State private var picked: [String: Set<String>] = [:]
    @State private var custom: [String: String] = [:]
    @State private var noting = false
    @State private var note = ""
    var body: some View {
        NavigationStack {
            Form {
                if let a = p.agentId {
                    LabeledContent("Session", value: c.title(a))
                    // The command is only known from the session's transcript; load it so the user can see what they allow.
                    if p.event == "approval/request", a != c.current { Button("Show the command") { c.open(a) } }
                }
                if p.event == "approval/request" {
                    Section("Tool") {
                        Text(p.request["toolName"] as? String ?? "?").font(.headline.monospaced())
                        if let r = ((p.request["displayReason"] as? J)?["en"] as? String) ?? p.request["reason"] as? String { Text(r) }
                        if p.agentId == c.current, let call = approvalCall(p.request, in: c.transcript) {
                            Text(call.text).font(.subheadline)
                            if let a = call.args, !a.isEmpty {
                                ScrollView { Text(a).font(.caption.monospaced()).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }
                                    .frame(maxHeight: 180)
                            }
                        }
                    }
                    Section {
                        Button("Allow once") { send("allowed-once") }.bold()
                        // Allow for this chat (Composer Plus): only for an Auto Review ask; the Mac remembers it for this chat
                        if isAutoReviewAsk, c.plus.contains("grants") {
                            Button("Allow for this chat") {
                                UINotificationFeedbackGenerator().notificationOccurred(.success)
                                c.run { try await c.allowForChat(p) }
                            }
                        }
                        Button("Deny", role: .destructive) { send("rejected") }
                        Button("Reject with note…") { noting = true }
                    } footer: {
                        if isAutoReviewAsk, c.plus.contains("grants") { Text("Allow for this chat: \(p.request["toolName"] as? String ?? "") runs without asking in this chat, with any arguments, until the time limit set on the Mac ends (1 hour by default). If the tool can write, that includes any write.") }
                    }
                } else {
                    ForEach(Question.parse(p.request)) { q in
                        Section {
                            Text(q.question).bold()
                            if let d = q.detail { Text(d).font(.caption).foregroundStyle(.secondary) }
                            if let ap = q.approve {
                                Button { sendAnswers([q.id: [ap]]) } label: { Label(ap, systemImage: "checkmark.circle.fill").bold() }
                            }
                            ForEach(q.options) { o in
                                Button { toggle(q, o.label) } label: {
                                    HStack {
                                        VStack(alignment: .leading) { Text(o.label); if let d = o.desc { Text(d).font(.caption).foregroundStyle(.secondary) } }
                                        Spacer(); if picked[q.id, default: []].contains(o.label) { Image(systemName: "checkmark") }
                                    }
                                }
                            }
                            TextField("Other answer", text: Binding(get: { custom[q.id] ?? "" }, set: { custom[q.id] = $0 }))
                        } header: { if let h = q.header { Text(h) } }
                    }
                    Section { Button("Send answer") { sendAnswers() }.bold() }
                }
                // Projection questions have no "next handler"; they stay open on the Mac and would just reappear on the next refresh.
                if p.event != "userQuestions/answer" {
                    Section { Button("Decide on Mac") { c.run { try await c.answer(p, nil) } } } footer: { Text("Hands this prompt back to the DSH window on your Mac.") }
                }
            }
            .navigationTitle(p.event == "approval/request" ? "Approval needed" : "Question")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $noting) {
                NavigationStack {
                    Form {
                        Section {
                            TextField("Tell the agent why, or what to do instead", text: $note, axis: .vertical).lineLimit(3...8)
                                .onChange(of: note) { _, v in if v.count > Client.rejectNoteMax { note = String(v.prefix(Client.rejectNoteMax)) } }
                        } footer: { Text("The agent reads the rejection and your note in the same turn.") }
                    }
                    .navigationTitle("Reject with note").navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { noting = false } }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Reject") {
                                UINotificationFeedbackGenerator().notificationOccurred(.warning)
                                let text = note
                                c.run { try await c.rejectWithNote(p, text); noting = false }
                            }.disabled(note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || c.rejectingNote.contains(p.id))
                        }
                    }
                }
                .presentationDetents([.medium])
            }
        }
    }
    private var isAutoReviewAsk: Bool { (p.request["reason"] as? String)?.hasPrefix("Auto review denied tool ") == true && p.agentId != nil }
    func toggle(_ q: Question, _ l: String) {
        var s = picked[q.id, default: []]
        if s.contains(l) { s.remove(l) } else { if !q.multi { s = [] }; s.insert(l) }
        picked[q.id] = s; UISelectionFeedbackGenerator().selectionChanged()
    }
    func send(_ v: String) {
        UINotificationFeedbackGenerator().notificationOccurred(v == "rejected" ? .warning : .success)
        c.run { try await c.answer(p, v) }
    }
    func sendAnswers(_ override: [String: Set<String>] = [:]) {
        let a: [J] = Question.parse(p.request).map { q in
            var item: J = ["id": q.id, "selected": Array(override[q.id] ?? picked[q.id, default: []])]
            if let t = custom[q.id]?.trimmingCharacters(in: .whitespaces), !t.isEmpty { item["custom"] = t }
            return item
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        c.run { try await c.answer(p, ["answers": a]) }
    }
}


// MARK: - Composer Plus (the dsh-composer-plus plugin on the Mac)

/// Secret input: a secure field for the agent's `request_secret`. Save sends the value to the Mac once (the Mac writes it
/// to an owner-only file and gives the agent only the path); Decline tells the agent that you did not give it. The value
/// stays only in this sheet's field until it goes.
struct SecretSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let ask: Client.SecretAsk
    @State private var value = ""
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    SecureField(ask.label, text: $value)
                        .textContentType(.password).autocorrectionDisabled().textInputAutocapitalization(.never)
                        .submitLabel(.done).onSubmit { save() }
                        .onChange(of: value) { _, v in if v.count > Client.secretMax { value = String(v.prefix(Client.secretMax)) } }
                } header: { if !ask.purpose.isEmpty { Text(ask.purpose) } } footer: {
                    Text("The agent gets only the path of a file on your Mac that holds the value. The file is deleted when this turn ends.")
                }
                Section { Button("Decline", role: .destructive) { send(nil) }.disabled(c.secretBusy) }
            }
            .navigationTitle("Secret: \(ask.label)").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save") { save() }.disabled(value.isEmpty || c.secretBusy) }
            }
            .onChange(of: c.secretAsk) { _, now in if now != ask { dismiss() } } // answered here, on the Mac, or the turn stopped
        }
        .presentationDetents([.medium])
    }
    private func save() { if !value.isEmpty { send(value) } }
    private func send(_ v: String?) {
        let a = ask
        c.run { if try await c.answerSecret(a, value: v) { value = ""; dismiss() } }
    }
}

/// Changes → a file → "Chats that changed this file": the chats of the same repository whose write/edit tools changed it,
/// newest first (the Mac reads them from its chat logs); a tap opens that chat at that request.
struct FileChatsView: View {
    @EnvironmentObject var c: Client
    let sessionId: String, path: String
    let done: () -> Void
    @State private var data: J?
    @State private var failed: String?
    var body: some View {
        List {
            Section {
                Text(path).font(.footnote.monospaced()).foregroundStyle(.secondary)
                Text("Chats of this repository whose write or edit tools changed this file, newest first. Tap one to open it at that request.").font(.footnote).foregroundStyle(.secondary)
                if data?["partial"] as? Bool == true { Text("Only the newest 300 chats of this repository were read.").font(.footnote).foregroundStyle(.secondary) }
                if let n = data?["unreadable"] as? Int, n > 0 { Text("\(n) chat(s) could not be read.").font(.footnote).foregroundStyle(.secondary) }
            }
            if let failed { Text(failed).foregroundStyle(.secondary) }
            else if let d = data {
                let rows = fileChatRows(d)
                if d["repo"] as? Bool == false { Text("This chat's folder is not a git repository.").foregroundStyle(.secondary) }
                else if rows.isEmpty { Text("No chat changed this file with its write or edit tools.").foregroundStyle(.secondary) }
                ForEach(rows, id: \.id) { r in
                    Button { done(); c.openMessage(r.sessionId, seq: r.seq) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            HStack {
                                Text(c.sessions.first { $0.id == r.sessionId }?.title ?? r.title ?? r.sessionId).bold().lineLimit(1)
                                if r.sessionId == sessionId { Text("this chat").font(.caption2).foregroundStyle(.secondary) }
                                Spacer()
                                if let t = r.time { Text(t, style: .date).font(.caption2).foregroundStyle(.secondary) }
                            }
                            Text((r.withdrawn ? String(localized: "Rolled back") : (r.request ?? "")) + (r.count > 1 ? " · ×\(r.count)" : ""))
                                .font(.footnote).foregroundStyle(.secondary).lineLimit(2)
                        }
                    }.foregroundStyle(.primary)
                }
            } else { ProgressView().frame(maxWidth: .infinity) }
        }
        .navigationTitle("Chats that changed this file").navigationBarTitleDisplayMode(.inline)
        .task {
            do { data = try await c.plusCall("file-chats", query: ["sessionId": sessionId, "path": path]) }
            catch is CancellationError {} catch { failed = userText(error) }
        }
    }
}

/// Branch per chat: one line under the title with the chat's branch, its changes and its push state.
struct BranchBar: View {
    let state: BranchState
    let open: () -> Void
    var body: some View {
        Button(action: open) {
            HStack(spacing: 6) {
                Image(systemName: "arrow.triangle.branch").accessibilityHidden(true)
                Text(verbatim: state.name).font(.caption.monospaced()).lineLimit(1).truncationMode(.middle)
                if !state.detail.isEmpty { Text(verbatim: "· " + state.detail).lineLimit(1) }
                Spacer(minLength: 0)
            }
            .font(.caption).foregroundStyle(.secondary).padding(.horizontal, 16).padding(.vertical, 4)
            .frame(maxWidth: .infinity).background(.bar)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text("Branch \(state.name)") + Text(verbatim: state.detail.isEmpty ? "" : ", " + state.detail))
    }
}

/// Changes panel: the chat's git changes, by mode; tap a file for its diff. Refreshes every 4 s while open. The branch
/// name (and the Tree button) opens the branch map. When the Mac has the map (`map`), the sheet opens on it, as the
/// desktop panel does: Back (Changes) shows the modes.
struct ChangesSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @AppStorage("changesMode") private var mode = "uncommitted"
    /// Hide whitespace changes (git diff -w): kept on this iPhone, used by every mode, the commit files and the diffs.
    @AppStorage("changesHideWhitespace") private var ws = false
    @State private var data: J?
    @State private var failed: String?
    private enum Page: Hashable { case map }
    /// A path, not a flag: a stack that starts with a page shows it at once (no push animation over the modes).
    @State private var path: [Page]
    @State private var fileChats: String?
    init(sessionId: String, map: Bool) { self.sessionId = sessionId; _path = State(initialValue: map ? [.map] : []) }
    private var hasFileChats: Bool { c.plus.contains("file-chats") }
    private static let modes: [(id: String, label: LocalizedStringKey)] = [("uncommitted", "Uncommitted"), ("unstaged", "Unstaged"), ("staged", "Staged"), ("branch", "Branch"), ("chat", "This chat")]
    private var hasTree: Bool { c.plus.contains("graph") }
    var body: some View {
        NavigationStack(path: $path) {
            List {
                // Five modes do not fit the phone's width as segments (Branch and This chat were off screen): a menu row
                // shows the current mode and lists all five.
                if let n = c.diffNotes[sessionId], !n.isEmpty {
                    Section {
                        ForEach(n) { x in VStack(alignment: .leading, spacing: 2) { Text("\(x.path):\(x.line)").font(.caption.monospaced()); Text(x.note).font(.footnote) } }
                            .onDelete { c.diffNotes[sessionId]?.remove(atOffsets: $0) }
                        Button("Send to composer") { c.sendDiffNotes(sessionId); dismiss() }.bold()
                        Button("Clear", role: .destructive) { c.diffNotes[sessionId] = nil }
                    } header: { Text("\(n.count) note(s) on the diff") }
                }
                Picker("Mode", selection: $mode) { ForEach(Self.modes, id: \.id) { Text($0.label).tag($0.id) } }
                // the row text toggles too, not only the switch (the switch keeps its own tap)
                Toggle(isOn: $ws) {
                    Text("Hide whitespace").frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle()).onTapGesture { ws.toggle() }
                }
                if let failed { Text(failed).foregroundStyle(.secondary) }
                else if let d = data {
                    if d["repo"] as? Bool == false { Text("This chat's folder is not a git repository.").foregroundStyle(.secondary) }
                    else if d["noUpstream"] as? Bool == true { Text("This branch has no upstream to compare with.").foregroundStyle(.secondary) }
                    else {
                        let files = d["files"] as? [J] ?? []
                        Section {
                            if mode == "chat" { Text(chatNote(d)).font(.footnote).foregroundStyle(.secondary) }
                            if files.isEmpty { Text(mode == "chat" ? "This chat's file tools did not change a file yet." : "No file changes yet").foregroundStyle(.secondary) }
                            ForEach(files.indices, id: \.self) { i in
                                let f = files[i], path = f["path"] as? String ?? ""
                                NavigationLink { DiffView(sessionId: sessionId, mode: mode, path: path) } label: { ChangedFileRow(f: f) }
                                    // Chats that changed this file: a swipe button (a tap) and the touch-and-hold menu.
                                    .swipeActions { if hasFileChats { Button { fileChats = path } label: { Label("Chats", systemImage: "bubble.left.and.text.bubble.right") }.tint(.indigo) } }
                                    .contextMenu { if hasFileChats { Button { fileChats = path } label: { Label("Chats that changed this file", systemImage: "bubble.left.and.text.bubble.right") } } }
                            }
                            let more = (d["total"] as? Int ?? files.count) - files.count
                            if more > 0 { Text("\(more) more file(s) not shown").font(.footnote).foregroundStyle(.secondary) }
                        } header: {
                            HStack {
                                // The branch name opens Tree (the branch map), as the branch chip on the Mac does.
                                Button { path = [.map] } label: {
                                    HStack(spacing: 4) {
                                        Text(d["branch"] as? String ?? "")
                                        if let u = d["upstream"] as? String { Text("→ \(u)") }
                                        if hasTree { Image(systemName: "point.3.connected.trianglepath.dotted") }
                                    }
                                }.disabled(!hasTree).accessibilityHint(hasTree ? Text("Show the branch map") : Text(""))
                                Spacer()
                                Text("+\(d["added"] as? Int ?? 0)").foregroundStyle(.green); Text("−\(d["deleted"] as? Int ?? 0)").foregroundStyle(.red)
                            }.font(.caption.monospacedDigit())
                        }
                    }
                } else { ProgressView().frame(maxWidth: .infinity) }
            }
            .navigationTitle("Changes").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if hasTree { ToolbarItem(placement: .topBarLeading) { Button("Tree") { path = [.map] } } }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .navigationDestination(for: Page.self) { _ in TreeView(sessionId: sessionId, done: { dismiss() }) }
            .navigationDestination(item: $fileChats) { FileChatsView(sessionId: sessionId, path: $0, done: { dismiss() }) }
            .refreshable { await load() }
            // the desktop panel refreshes every 4 s while it is on screen; This chat reads the chat's log: every 15 s
            .task(id: "\(mode) \(ws)") { data = nil; while !Task.isCancelled { await load(); try? await Task.sleep(for: .seconds(mode == "chat" ? 15 : 4)) } }
        }
    }
    private func load() async {
        do { data = try await c.plusCall("changes", query: changesQuery(sessionId, mode: mode, ws: ws)); failed = nil }
        catch is CancellationError {} catch { failed = String(localized: "Could not read changes.") + " " + userText(error) }
    }
    /// This chat: what the files are compared with, and the files that are not shown.
    private func chatNote(_ d: J) -> String {
        let base = d["base"] as? String
        var s = [base == "snapshot" ? String(localized: "Compared with the project before this chat's first message.")
            : base == "partial" ? String(localized: "Compared with the project before message #\(d["since"] as? Int ?? 0): Turn rollback keeps only the 50 newest snapshots, so earlier changes are not counted.")
            : String(localized: "Compared with the last commit.")]
        if let n = d["outside"] as? Int, n > 0 { s.append(String(localized: "\(n) file(s) outside this folder are not shown.")) }
        if let n = d["skipped"] as? Int, n > 0 { s.append(String(localized: "\(n) file(s) that are not regular files are not shown.")) }
        return s.joined(separator: " ")
    }
}

/// One changed file: name, folder and +/− (or new / binary).
struct ChangedFileRow: View {
    let f: J
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(((f["path"] as? String ?? "") as NSString).lastPathComponent).font(.subheadline.monospaced()).lineLimit(1)
                Text(((f["path"] as? String ?? "") as NSString).deletingLastPathComponent).font(.caption2).foregroundStyle(.secondary).lineLimit(1).truncationMode(.head)
            }
            Spacer()
            if f["untracked"] as? Bool == true { Text("new").font(.caption2).foregroundStyle(.secondary) }
            if f["binary"] as? Bool == true { Text("binary").font(.caption2).foregroundStyle(.secondary) }
            else { Text("+\(f["added"] as? Int ?? 0)").foregroundStyle(.green); Text("−\(f["deleted"] as? Int ?? 0)").foregroundStyle(.red) }
        }.font(.caption.monospacedDigit())
    }
}

/// A ref tag: local branch (green), remote (outlined), tag (amber), detached HEAD (red).
struct RefTag: View {
    let ref: GraphRef
    var body: some View {
        let tint: Color = ref.kind == "local" ? .green : ref.kind == "tag" ? .orange : ref.kind == "head" ? .red : .secondary
        Text(ref.name).font(.caption2.weight(ref.current ? .semibold : .regular)).lineLimit(1)
            .padding(.horizontal, 5).padding(.vertical, 1)
            .foregroundStyle(ref.kind == "remote" ? Color.primary : tint)
            .background(ref.kind == "remote" ? Color.clear : tint.opacity(0.15), in: RoundedRectangle(cornerRadius: 4))
            .overlay { if ref.kind == "remote" { RoundedRectangle(cornerRadius: 4).stroke(Color.secondary.opacity(0.5)) } }
    }
}

/// Changes → Tree: the branch map, as on the Mac in a phone form. Three count cards (a tap shows only those branches, a
/// second tap all again), then a box for each branch in tree order (the main branch first, each branch under its target,
/// indented by its level): blue = the main branch, green = the main branch has its work, orange = not yet. Under a box:
/// the arrow to its target (solid: merged, dashed: waiting) and a pill: ✅ Merged opens the merge commit's files,
/// ⏳ Waiting the files that the branch brings into its target. A box opens the branch's commits. A Mac from before the
/// map (no `state`) gets the old list: local branches, then remote ones.
struct TreeView: View {
    @EnvironmentObject var c: Client
    @Environment(\.dynamicTypeSize) private var typeSize
    let sessionId: String
    /// Closes the Changes sheet (the map can be its first screen, so it needs its own Done).
    let done: () -> Void
    @State private var branches: [GraphBranch] = []
    @State private var more = false
    @State private var partial = false
    @State private var loaded = false
    @State private var failed: String?
    /// The count card that filters the map: "all", "merged" or "waiting".
    @State private var filter = "all"
    private enum Open: Hashable { case branch(GraphBranch), merge(GraphBranch), pending(GraphBranch) }
    @State private var open: Open?
    private var isMap: Bool { loaded && failed == nil && branches.contains { !$0.state.isEmpty } }
    var body: some View {
        Group {
            if isMap { map } else {
                List {
                    if let failed { Text(failed).foregroundStyle(.secondary) }
                    else if !loaded { ProgressView().frame(maxWidth: .infinity) }
                    else if branches.isEmpty { Text("This repository has no commits yet.").foregroundStyle(.secondary) }
                    section("Local branches", branches.filter { $0.kind != "remote" })
                    section("Remote branches", branches.filter { $0.kind == "remote" })
                    if more { Text("Only \(branches.count) branches are shown.").font(.footnote).foregroundStyle(.secondary) }
                }
            }
        }
        .navigationTitle(isMap || !loaded ? Text("Branch map") : Text("Branches")).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done", action: done) } }
        .navigationDestination(item: $open) { o in
            switch o {
            case .branch(let b): BranchView(sessionId: sessionId, branch: b)
            // The merge commit's own subject is not in the map: the header says which branch went where.
            case .merge(let b): CommitView(sessionId: sessionId, commit: GraphCommit(sha: b.merge ?? "", subject: "✅ \(b.name) → \(name(b.target))"))
            case .pending(let b): PendingView(sessionId: sessionId, branch: b, target: b.target ?? "", targetName: name(b.target))
            }
        }
        .refreshable { await load() }
        // Each time the map shows again (back from a branch), it reads the branches again.
        .task { await load() }
    }
    private var map: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                let cards = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 8)) : AnyLayout(HStackLayout(spacing: 8))
                cards {
                    card("all", branches.count, "Total branches", .primary)
                    card("merged", branches.filter { $0.state == "merged" }.count, "Merged", .green)
                    card("waiting", branches.filter { $0.state == "waiting" }.count, "Waiting to merge", .orange)
                }
                ForEach(mapFilter(branches, filter)) { node($0.branch).opacity($0.picked ? 1 : 0.45) }
                if partial { Text("This repository has a long history: only the newest commits were read, so some arrows can be wrong.").font(.footnote).foregroundStyle(.secondary) }
                if more { Text("Only \(branches.count) branches are shown.").font(.footnote).foregroundStyle(.secondary) }
                VStack(alignment: .leading, spacing: 4) {
                    legend(.green, "Green: in the main branch")
                    legend(.orange, "Orange: not in the main branch yet")
                    legend(.blue, "Blue: main branch")
                }.font(.caption).foregroundStyle(.secondary).padding(.top, 4)
            }
            .padding()
        }
    }
    private func card(_ id: String, _ count: Int, _ label: LocalizedStringKey, _ tint: Color) -> some View {
        let on = filter == id
        return Button { filter = on || id == "all" ? "all" : id } label: {
            VStack(spacing: 2) {
                Text("\(count)").font(.title2.weight(.semibold)).monospacedDigit()
                Text(label).font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
            }
            .foregroundStyle(tint).frame(maxWidth: .infinity).padding(.vertical, 10).padding(.horizontal, 4)
            .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 12))
            .overlay { if on && id != "all" { RoundedRectangle(cornerRadius: 12).stroke(tint, lineWidth: 1.5) } }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(label) + Text(verbatim: ": \(count)"))
        .accessibilityAddTraits(on ? .isSelected : [])
        .accessibilityHint(on || id == "all" ? Text("Show all branches") : Text("Show only these branches"))
    }
    /// One branch: its box, then (when it has a target) the arrow and the Merged or Waiting pill.
    private func node(_ b: GraphBranch) -> some View {
        let tint: Color = b.state == "main" ? .blue : b.reached ? .green : .orange
        return VStack(alignment: .leading, spacing: 4) {
            Button { open = .branch(b) } label: {
                BranchRow(b: b).padding(10)
                    .background(tint.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                    .overlay { RoundedRectangle(cornerRadius: 12).stroke(tint, lineWidth: b.state == "main" ? 2 : 1.5) }
                    .contentShape(RoundedRectangle(cornerRadius: 12))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(boxLabel(b)).accessibilityHint(Text("Show its commits"))
            if b.state != "main", let t = b.target {
                let merged = b.state == "merged", to = name(t)
                HStack(spacing: 6) {
                    MapArrow().stroke(style: StrokeStyle(lineWidth: 1.25, dash: merged ? [] : [3, 2])).frame(width: 18, height: 14)
                        .foregroundStyle(.secondary).accessibilityHidden(true)
                    Text(verbatim: to).font(.caption).foregroundStyle(.secondary).lineLimit(1).truncationMode(.middle).accessibilityHidden(true)
                    Button { open = merged ? .merge(b) : .pending(b) } label: {
                        (Text(verbatim: merged ? "✅ " : "⏳ ") + (merged ? Text("Merged") : Text("Waiting"))).font(.caption)
                            .padding(.horizontal, 10).padding(.vertical, 4)
                            .background(Color(.secondarySystemBackground), in: Capsule())
                            .overlay { Capsule().stroke(Color.secondary.opacity(0.35)) }
                    }
                    .buttonStyle(.plain)
                    // A fast-forward has no merge commit: nothing to open.
                    .disabled(merged && b.merge == nil)
                    .accessibilityLabel(merged ? Text("Merged into \(to)") : Text("Waiting to merge into \(to)"))
                    .accessibilityHint(merged ? (b.merge == nil ? Text("") : Text("Show the files of the merge commit")) : Text("Show the files that \(b.name) brings into \(to)"))
                    Spacer(minLength: 0)
                }
                .padding(.leading, 12)
            }
        }
        // ponytail: the indent stops at level 5, so a deep tree still fits a phone's width.
        .padding(.leading, CGFloat(min(b.level, 5)) * 14)
    }
    private func legend(_ tint: Color, _ text: LocalizedStringKey) -> some View {
        HStack(spacing: 6) { RoundedRectangle(cornerRadius: 3).stroke(tint, lineWidth: 2).frame(width: 10, height: 10).accessibilityHidden(true); Text(text) }
    }
    /// The box as VoiceOver reads it: name, current, its color's meaning, last commit.
    private func boxLabel(_ b: GraphBranch) -> String {
        let state = b.state == "main" ? String(localized: "Main branch") : b.reached ? String(localized: "In the main branch") : String(localized: "Not in the main branch yet")
        return ([b.name] + (b.current ? [String(localized: "current")] : []) + [state, b.subject]).filter { !$0.isEmpty }.joined(separator: ", ")
    }
    private func name(_ ref: String?) -> String { branches.first { $0.ref == ref }?.name ?? ref ?? "" }
    @ViewBuilder private func section(_ title: LocalizedStringKey, _ list: [GraphBranch]) -> some View {
        if !list.isEmpty {
            Section(title) {
                ForEach(list) { b in NavigationLink { BranchView(sessionId: sessionId, branch: b) } label: { BranchRow(b: b) } }
            }
        }
    }
    private func load() async {
        do {
            let d = try await c.plusCall("graph", query: ["sessionId": sessionId])
            if d["repo"] as? Bool == false { failed = String(localized: "This chat's folder is not a git repository."); return }
            branches = (d["branches"] as? [J] ?? []).compactMap(GraphBranch.init); more = d["more"] as? Bool == true
            partial = d["partial"] as? Bool == true; failed = nil; loaded = true
        } catch is CancellationError {} catch { failed = String(localized: "Could not read changes.") + " " + userText(error) }
    }
}

/// The map's arrow from a branch to its target: down, then right, with a head (dashed while the branch waits).
struct MapArrow: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX + 2, y: r.minY)); p.addLine(to: CGPoint(x: r.minX + 2, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY))
        p.move(to: CGPoint(x: r.maxX - 4, y: r.midY - 4)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX - 4, y: r.midY + 4))
        return p
    }
}

/// Changes → Tree → ⏳ Waiting: the files that a branch brings into its target (from their merge base); tap one for its diff.
struct PendingView: View {
    @EnvironmentObject var c: Client
    let sessionId: String, branch: GraphBranch, target: String, targetName: String
    @AppStorage("changesHideWhitespace") private var ws = false
    @State private var data: J?
    @State private var failed: String?
    var body: some View {
        List {
            Section {
                Text(verbatim: "⏳ \(branch.name) → \(targetName)").font(.subheadline.weight(.semibold))
                Text("Show the files that \(branch.name) brings into \(targetName)").font(.caption).foregroundStyle(.secondary)
            }
            if let failed { Text(failed).foregroundStyle(.secondary) }
            else if let d = data {
                let files = d["files"] as? [J] ?? []
                Section {
                    if files.isEmpty { Text("This branch brings no file changes into \(targetName).").foregroundStyle(.secondary) }
                    ForEach(files.indices, id: \.self) { i in
                        let f = files[i], path = f["path"] as? String ?? ""
                        NavigationLink { DiffView(sessionId: sessionId, mode: "pending", path: path, pending: (branch.ref, target)) } label: { ChangedFileRow(f: f) }
                    }
                    let more = (d["total"] as? Int ?? files.count) - files.count
                    if more > 0 { Text("\(more) more file(s) not shown").font(.footnote).foregroundStyle(.secondary) }
                } header: {
                    HStack { Spacer(); Text("+\(d["added"] as? Int ?? 0)").foregroundStyle(.green); Text("−\(d["deleted"] as? Int ?? 0)").foregroundStyle(.red) }.font(.caption.monospacedDigit())
                }
            } else { ProgressView().frame(maxWidth: .infinity) }
        }
        .navigationTitle(branch.name).navigationBarTitleDisplayMode(.inline)
        .refreshable { await load() }
        .task(id: ws) { await load() }
    }
    private func load() async {
        do { data = try await c.plusCall("changes", query: changesQuery(sessionId, mode: "pending", ws: ws, pending: (branch.ref, target))); failed = nil }
        catch is CancellationError {} catch { data = nil; failed = String(localized: "Could not read changes.") + " " + userText(error) }
    }
}

/// One branch: its name (current marked), the date and subject of its last commit.
struct BranchRow: View {
    let b: GraphBranch
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 6) {
                Text(b.name).font(.subheadline.weight(b.current ? .semibold : .regular)).lineLimit(1).truncationMode(.middle)
                if b.current {
                    Text("current").font(.caption2).foregroundStyle(.green)
                        .padding(.horizontal, 5).padding(.vertical, 1).background(Color.green.opacity(0.15), in: RoundedRectangle(cornerRadius: 4))
                }
                Spacer(minLength: 4)
                if b.time > 0 { Text(Date(timeIntervalSince1970: TimeInterval(b.time)).formatted(date: .abbreviated, time: .omitted)).font(.caption2).foregroundStyle(.secondary) }
            }
            Text(b.subject).font(.caption).foregroundStyle(.secondary).lineLimit(1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// One branch's commits, newest first (its first-parent line), with the tags and other branches on each; tap one for
/// its files.
struct BranchView: View {
    @EnvironmentObject var c: Client
    let sessionId: String, branch: GraphBranch
    @State private var commits: [GraphCommit] = []
    @State private var head: String?
    @State private var more = false
    @State private var loaded = false
    @State private var failed: String?
    var body: some View {
        List {
            if let failed { Text(failed).foregroundStyle(.secondary) }
            else if !loaded { ProgressView().frame(maxWidth: .infinity) }
            ForEach(commits) { cm in NavigationLink { CommitView(sessionId: sessionId, commit: cm) } label: { row(cm) } }
            if more { Text("Only the newest \(commits.count) commits are shown.").font(.footnote).foregroundStyle(.secondary) }
        }
        .navigationTitle(branch.name).navigationBarTitleDisplayMode(.inline)
        .refreshable { await load() }
        .task { await load() }
    }
    private func load() async {
        do {
            let d = try await c.plusCall("graph", query: ["sessionId": sessionId, "ref": branch.ref])
            if d["repo"] as? Bool == false { failed = String(localized: "This chat's folder is not a git repository."); return }
            commits = (d["commits"] as? [J] ?? []).compactMap(GraphCommit.init)
            head = d["head"] as? String; more = d["more"] as? Bool == true; failed = nil; loaded = true
        } catch is CancellationError {} catch { commits = []; failed = String(localized: "Could not read changes.") + " " + userText(error) }
    }
    private func row(_ cm: GraphCommit) -> some View {
        HStack(spacing: 6) {
            VStack(alignment: .leading, spacing: 2) {
                Text(cm.subject).font(.footnote.weight(cm.sha == head ? .semibold : .regular)).lineLimit(1)
                HStack(spacing: 6) {
                    Text(cm.sha.prefix(7)).monospaced()
                    if cm.time > 0 { Text(Date(timeIntervalSince1970: TimeInterval(cm.time)).formatted(date: .abbreviated, time: .omitted)) }
                }.font(.caption2).foregroundStyle(.secondary)
            }
            Spacer(minLength: 4)
            ForEach(Array(commitTags(cm, of: branch).prefix(2).enumerated()), id: \.offset) { _, ref in RefTag(ref: ref) }
        }
        .accessibilityElement(children: .combine)
    }
}

/// One commit: its subject, id, author, date and refs, and its files (against the first parent); tap a file for its diff.
struct CommitView: View {
    @EnvironmentObject var c: Client
    let sessionId: String, commit: GraphCommit
    @AppStorage("changesHideWhitespace") private var ws = false
    @State private var data: J?
    @State private var failed: String?
    var body: some View {
        List {
            Section {
                Text(commit.subject).font(.subheadline.weight(.semibold))
                HStack(spacing: 6) {
                    Text(commit.sha.prefix(7)).font(.caption.monospaced())
                    Text(commit.author).font(.caption)
                    if commit.time > 0 { Text(Date(timeIntervalSince1970: TimeInterval(commit.time)), style: .date).font(.caption) }
                }.foregroundStyle(.secondary)
                if !commit.refs.isEmpty { HStack(spacing: 4) { ForEach(Array(commit.refs.enumerated()), id: \.offset) { _, ref in RefTag(ref: ref) } } }
            }
            if let failed { Text(failed).foregroundStyle(.secondary) }
            else if let d = data {
                let files = d["files"] as? [J] ?? []
                Section {
                    if files.isEmpty { Text("This commit changes no files.").foregroundStyle(.secondary) }
                    ForEach(files.indices, id: \.self) { i in
                        let f = files[i], path = f["path"] as? String ?? ""
                        NavigationLink { DiffView(sessionId: sessionId, mode: "commit", path: path, commit: commit.sha) } label: { ChangedFileRow(f: f) }
                    }
                } header: {
                    HStack { Spacer(); Text("+\(d["added"] as? Int ?? 0)").foregroundStyle(.green); Text("−\(d["deleted"] as? Int ?? 0)").foregroundStyle(.red) }.font(.caption.monospacedDigit())
                }
            } else { ProgressView().frame(maxWidth: .infinity) }
        }
        .navigationTitle(String(commit.sha.prefix(7))).navigationBarTitleDisplayMode(.inline)
        .task(id: ws) {
            // A commit never changes: one load, no refresh.
            do { data = try await c.plusCall("changes", query: changesQuery(sessionId, mode: "commit", ws: ws, commit: commit.sha)) }
            catch is CancellationError {} catch { failed = String(localized: "Could not read changes.") + " " + userText(error) }
        }
    }
}

/// A unified patch from its first hunk, colored by line (Changes, Project memory → History).
struct PatchLines: View {
    let patch: String
    var truncated = false
    /// Diff notes: touch and hold a line → Add note… (one line on the phone). Nil: no menu.
    var note: ((_ row: (line: String, old: Int?, new: Int?)) -> Void)? = nil
    var body: some View {
        // Number first, then hide header rows: a removed "-- …" line shows as "--- …" and must still count.
        let lines = numberedPatch(patch.split(separator: "\n", omittingEmptySubsequences: false).drop { !$0.hasPrefix("@@") }.map(String.init))
            .filter { !$0.line.hasPrefix("--- ") && !$0.line.hasPrefix("+++ ") }
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(lines.enumerated()), id: \.offset) { _, r in
                let l = r.line
                Text(l.isEmpty ? " " : l).font(.caption.monospaced())
                    .foregroundStyle(l.hasPrefix("@@") ? Color.secondary : .primary)
                    .padding(.horizontal, 8).frame(maxWidth: .infinity, alignment: .leading)
                    .background(l.hasPrefix("+") ? Color.green.opacity(0.12) : l.hasPrefix("-") ? Color.red.opacity(0.12) : .clear)
                    .contextMenu { if let note, r.old != nil || r.new != nil { Button { note(r) } label: { Label("Add note…", systemImage: "text.bubble") } } }
            }
            if truncated { Text("Diff truncated.").font(.caption).foregroundStyle(.secondary).padding(8) }
        }
        .textSelection(.enabled)
    }
}

/// One file's diff: the patch from its first hunk, colored by line.
struct DiffView: View {
    @EnvironmentObject var c: Client
    let sessionId: String, mode: String, path: String
    var commit: String? = nil
    /// Mode "pending": the branch and its target.
    var pending: (ref: String, target: String)? = nil
    @AppStorage("changesHideWhitespace") private var ws = false
    @State private var d: J?
    @State private var failed: String?
    @State private var noting: (line: String, old: Int?, new: Int?)?
    @State private var noteText = ""
    var body: some View {
        ScrollView([.vertical, .horizontal]) {
            if let failed { Text(failed).foregroundStyle(.secondary).padding() }
            else if let d {
                if d["binary"] as? Bool == true { Text("binary").foregroundStyle(.secondary).padding() }
                PatchLines(patch: d["patch"] as? String ?? "", truncated: d["truncated"] as? Bool == true,
                           note: c.plus.contains("diff") ? { r in noting = r; noteText = "" } : nil)
            } else { ProgressView().padding() }
        }
        .navigationTitle((path as NSString).lastPathComponent).navigationBarTitleDisplayMode(.inline)
        .alert("Note on this line", isPresented: Binding(get: { noting != nil }, set: { if !$0 { noting = nil } })) {
            TextField("What should the agent do here?", text: $noteText)
            Button("Save note") { if let r = noting { c.addDiffNote(sessionId, path: path, row: r, note: noteText) }; noting = nil }
            Button("Cancel", role: .cancel) { noting = nil }
        } message: { Text(noting?.line ?? "") }
        .task(id: ws) {
            do { d = try await c.plusCall("diff", query: changesQuery(sessionId, mode: mode, ws: ws, commit: commit, path: path, pending: pending)) }
            catch { failed = userText(error) }
        }
    }
}

/// Feature ideas: the chat's model suggests features for this project as cards. Swipe right or Plan: a new chat plans
/// it; Build now: a new chat builds it at once; swipe left: skip; Later: save it in this project's list.
struct IdeasSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @State private var deck: [J] = []
    @State private var skipped: [J] = []
    @State private var later: [J] = []
    @State private var history: [J]?
    /// One network action at a time, as on the desktop.
    @State private var busy: LocalizedStringKey?
    @State private var drag: CGSize = .zero
    /// Optional focus topic: the model suggests only features about it. A preset chip fills it; the same chip again empties it.
    @State private var focus = ""
    @State private var copied = false
    /// The topic field and the six preset chips; used above the empty state and above the cards.
    private var focusBox: some View {
        VStack(alignment: .leading, spacing: 8) {
            TextField("Focus (optional), e.g. performance", text: $focus)
                .textFieldStyle(.roundedBorder).submitLabel(.go).onSubmit { suggest() }
                .onChange(of: focus) { _, v in if v.utf16.count > focusMax { focus = clampFocus(v) } }
                .accessibilityLabel("Focus topic")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(focusPresets, id: \.self) { p in
                        // The topic in the UI language, as the web writes it (the Mac's model reads any language).
                        let on = focus.trimmingCharacters(in: .whitespaces) == focusLabel(p)
                        Button { focus = on ? "" : focusLabel(p) } label: { Text(verbatim: focusLabel(p)).font(.footnote) }
                            .buttonStyle(.bordered).tint(on ? .accentColor : .secondary).accessibilityAddTraits(on ? .isSelected : [])
                    }
                }
            }
        }
    }
    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                if let top = deck.first {
                    focusBox
                    HStack {
                        Text("\(deck.count) idea(s) left").font(.footnote).foregroundStyle(.secondary)
                        Spacer()
                        Button { suggest() } label: { Label("More ideas", systemImage: "sparkles") }.font(.footnote)
                    }
                    card(top)
                        .offset(drag).rotationEffect(.degrees(Double(drag.width) / 25))
                        .gesture(DragGesture().onChanged { drag = $0.translation }.onEnded { g in
                            let w = g.translation.width, h = g.translation.height
                            withAnimation(.snappy) { drag = .zero }
                            if w > 110 { start(top, plan: true) } else if w < -110 { skip(top) } else if h > 110 { saveLater(top) }
                        })
                    HStack(spacing: 14) {
                        action("xmark", "Skip this idea") { skip(top) }
                        action("bookmark", "Save for later") { saveLater(top) }
                        action("bolt.fill", "Build now") { start(top, plan: false) }
                        action("checkmark", "Plan") { start(top, plan: true) }.tint(.accentColor)
                    }
                    if !skipped.isEmpty { Button("Undo") { deck.insert(skipped.removeLast(), at: 0) }.font(.footnote) }
                } else {
                    Spacer()
                    Image(systemName: "lightbulb").font(.system(size: 40)).foregroundStyle(.tint).accessibilityHidden(true)
                    Text("Feature ideas for this project").font(.title3.bold())
                    Text("The chat's model reads a short summary of this project (README, manifest, recent commits) and suggests features. Nothing in the project changes.")
                        .font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center).padding(.horizontal, 24)
                    focusBox.padding(.horizontal, 24)
                    Button { suggest() } label: { Label(skipped.isEmpty ? "Suggest features" : "More ideas", systemImage: "sparkles").frame(maxWidth: .infinity).padding(.vertical, 4) }
                        .buttonStyle(.borderedProminent).controlSize(.large).padding(.horizontal, 24)
                    Spacer()
                }
                if let busy { HStack(spacing: 8) { ProgressView(); Text(busy) }.font(.footnote).foregroundStyle(.secondary) }
            }
            .padding()
            .disabled(busy != nil)
            .navigationTitle("Feature ideas").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
                ToolbarItem(placement: .topBarLeading) {
                    Menu {
                        NavigationLink { laterList } label: { Label("Later (\(later.count))", systemImage: "bookmark") }
                        NavigationLink { historyList } label: { Label("History", systemImage: "clock") }
                    } label: { Image(systemName: "tray.full") }.accessibilityLabel("Saved ideas")
                }
            }
            .task { if let o = try? await c.plusCall("later", query: ["sessionId": sessionId]) { later = o["ideas"] as? [J] ?? [] } }
        }
    }
    private func card(_ i: J) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text(i["title"] as? String ?? "").font(.title3.bold()); Spacer(); if let e = i["effort"] as? String { Text(e == "small" ? "Small" : e == "medium" ? "Medium" : e == "large" ? "Large" : LocalizedStringKey(e.capitalized)).font(.caption).padding(.horizontal, 8).padding(.vertical, 3).background(.quaternary, in: Capsule()) } }
            Text(i["summary"] as? String ?? "")
            if let w = i["why"] as? String { Text(w).font(.footnote).foregroundStyle(.secondary) }
        }
        .padding(18).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }
    private func action(_ icon: String, _ label: LocalizedStringKey, _ f: @escaping () -> Void) -> some View {
        Button(action: f) { Image(systemName: icon).font(.title3.weight(.semibold)).frame(width: 54, height: 54).background(Color(.tertiarySystemFill), in: Circle()) }
            .buttonStyle(.plain).accessibilityLabel(label)
    }
    private func brief(_ i: J) -> J { i.filter { ["title", "summary", "why", "effort"].contains($0.key) } }
    private func run(_ what: LocalizedStringKey, _ op: @escaping () async throws -> Void) {
        guard busy == nil else { return }
        busy = what
        Task { defer { busy = nil }; do { try await op() } catch { c.error = userText(error) } }
    }
    private func suggest() {
        run("Thinking of ideas…") {
            // A focus goes only when it has text, so an empty field sends the same request as before. More ideas adds cards.
            var body: J = ["sessionId": sessionId, "locale": Locale.preferredLanguages.first ?? "en"]
            let topic = focus.trimmingCharacters(in: .whitespacesAndNewlines)
            if !topic.isEmpty { body["focus"] = topic }
            let o = try await c.plusCall("ideas", body: body)
            // More ideas adds to the cards left (as on the Mac); a fresh deck forgets the old Undo list.
            if deck.isEmpty { skipped = [] }
            deck += o["ideas"] as? [J] ?? []
        }
    }
    private func skip(_ i: J) { withAnimation(.snappy) { deck.removeFirst(); skipped.append(i) } }
    private func saveLater(_ i: J) {
        run("Saving…") {
            let o = try await c.plusCall("later", body: ["sessionId": sessionId, "add": brief(i)])
            later = o["ideas"] as? [J] ?? later; withAnimation(.snappy) { deck.removeAll { $0["id"] as? String == i["id"] as? String } }
        }
    }
    /// Plan: the new chat starts in plan mode, so nothing changes before the plan is approved. Build now: no plan.
    private func start(_ i: J, plan: Bool) {
        run("Starting a chat for this idea…") {
            let o = try await c.plusCall("ideas", body: ["sessionId": sessionId, "idea": brief(i), "plan": plan])
            deck.removeAll { $0["id"] as? String == i["id"] as? String }
            try? await c.loadSessions()
            if let sid = o["sessionId"] as? String { dismiss(); c.open(sid) }
        }
    }
    private var laterList: some View {
        List {
            // The running action (an issue call can take up to a minute): the main view's note is not on this page.
            if let busy { HStack(spacing: 8) { ProgressView(); Text(busy) }.font(.footnote).foregroundStyle(.secondary) }
            if later.isEmpty { Text("No ideas saved for later.").foregroundStyle(.secondary) }
            ForEach(later.indices, id: \.self) { n in
                let i = later[n], id = i["id"] as? String ?? ""
                VStack(alignment: .leading, spacing: 4) {
                    Text(i["title"] as? String ?? "").bold(); Text(i["summary"] as? String ?? "").font(.footnote).foregroundStyle(.secondary)
                    // Open GitHub issue (the Mac's gh login): then the link shows here and opens in Safari.
                    if let issue = issueLink(i["issue"]) {
                        Link(destination: issue.url) { Label("Issue #\(issue.number)", systemImage: "arrow.up.right.square").frame(minHeight: 44).contentShape(Rectangle()) }.font(.footnote)
                    } else if c.plus.contains("later") {
                        Button { run("Opening the GitHub issue…") { await issueLater(id) } } label: { Label("Open GitHub issue", systemImage: "exclamationmark.circle").frame(minHeight: 44).contentShape(Rectangle()) }
                            .font(.footnote).buttonStyle(.borderless).disabled(busy != nil)
                    }
                }
                    .swipeActions {
                        Button(role: .destructive) { run("Saving…") { later = (try await c.plusCall("later", body: ["sessionId": sessionId, "remove": id]))["ideas"] as? [J] ?? later } } label: { Label("Remove", systemImage: "trash") }
                        Button { startLater(["start": id, "plan": false]) } label: { Label("Build now", systemImage: "bolt.fill") }.tint(.orange)
                        Button { startLater(["start": id]) } label: { Label("Plan", systemImage: "checkmark") }.tint(.accentColor)
                    }
            }
            if later.count >= 2 { Button("Plan all (\(later.count))") { startLater(["startAll": later.compactMap { $0["id"] as? String }]) } }
            // Copy as checklist: local, no network call; it stays on while another action runs.
            if !later.isEmpty {
                Button {
                    UIPasteboard.general.string = laterChecklist(later); copied = true
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                    Task { try? await Task.sleep(for: .seconds(2)); copied = false }
                } label: { Label(copied ? "Copied" : "Copy as checklist", systemImage: copied ? "checkmark" : "checklist") }
            }
        }
        .navigationTitle("Saved for later")
    }
    /// The Mac runs its own `gh` for the saved idea; a failure (no login, no GitHub remote) shows gh's reason and the list
    /// is read again, because a time-out can still have made the issue.
    private func issueLater(_ id: String) async {
        // One address with a time-out above the Mac's 60 s gh limit: the 5 s fallback to a second address would find the
        // first gh call still running (409) and show a false error.
        do { later = (try await c.plusCall("later", body: ["sessionId": sessionId, "issue": id], wait: 75))["ideas"] as? [J] ?? later }
        catch {
            c.error = userText(error)
            if let o = try? await c.plusCall("later", query: ["sessionId": sessionId]) { later = o["ideas"] as? [J] ?? later }
        }
    }
    private func startLater(_ b: J) {
        run("Starting a chat for this idea…") {
            let o = try await c.plusCall("later", body: b.merging(["sessionId": sessionId]) { a, _ in a })
            later = o["ideas"] as? [J] ?? later
            try? await c.loadSessions()
            if let sid = o["sessionId"] as? String { dismiss(); c.open(sid) }
        }
    }
    private var historyList: some View {
        List {
            Text("These ideas are not suggested again. Forget one to allow it again.").font(.footnote).foregroundStyle(.secondary)
            if history?.isEmpty == true { Text("No earlier ideas yet.").foregroundStyle(.secondary) }
            ForEach((history ?? []).indices, id: \.self) { n in
                let i = history![n], id = i["id"] as? String ?? ""
                VStack(alignment: .leading, spacing: 4) {
                    HStack { Text(i["title"] as? String ?? "").bold(); Spacer(); Text(i["started"] as? Bool == true ? "Started" : "Suggested").font(.caption2).foregroundStyle(.secondary) }
                    Text(i["summary"] as? String ?? "").font(.footnote).foregroundStyle(.secondary)
                }
                .swipeActions { Button(role: .destructive) { run("Saving…") { history = (try await c.plusCall("idea-history", body: ["sessionId": sessionId, "remove": id]))["ideas"] as? [J] } } label: { Label("Forget", systemImage: "trash") } }
            }
            if history?.isEmpty == false { Button("Forget all", role: .destructive) { run("Saving…") { history = (try await c.plusCall("idea-history", body: ["sessionId": sessionId, "clear": true]))["ideas"] as? [J] } } }
        }
        .navigationTitle("History")
        .task { history = (try? await c.plusCall("idea-history", query: ["sessionId": sessionId]))?["ideas"] as? [J] ?? [] }
    }
}

/// Turn rollback: take this message and everything after it out of the chat (and out of the model's context), and
/// put its text back in the composer. "Chat and files" also puts the project files back as they were before it.
struct RollbackSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let line: Line
    let onText: (String) -> Void
    @State private var files: [(path: String, action: String)]?
    @State private var checked = false
    @State private var working = false
    var body: some View {
        NavigationStack {
            Form {
                Section { Text(line.text).lineLimit(4).foregroundStyle(.secondary) } header: { Text("Roll back to before this message") }
                Section {
                    Button("Chat only") { go(files: false) }
                    if !checked { HStack { ProgressView(); Text("Checking the project files…") }.foregroundStyle(.secondary) }
                    else if let files, !files.isEmpty {
                        Button("Chat and files") { go(files: true) }
                        Text("Also put \(files.count) files back as they were before this message:").font(.footnote)
                        ForEach(files.prefix(20), id: \.path) { f in
                            Label(f.path, systemImage: f.action == "delete" ? "trash" : f.action == "create" ? "plus" : "arrow.uturn.backward").font(.caption.monospaced()).lineLimit(1)
                        }
                    }
                } footer: { Text("A running turn stops first. The chat log is not rewritten: a hidden marker hides the withdrawn part.") }
            }
            .disabled(working)
            .navigationTitle("Roll back").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                if working { ToolbarItem(placement: .principal) { ProgressView() } }
            }
            .task { if let s = line.seq { files = try? await c.rollbackPreview(s) }; checked = true }
        }
        .presentationDetents([.medium, .large])
    }
    private func go(files: Bool) {
        guard let s = line.seq, !working else { return }
        working = true
        Task {
            defer { working = false }
            do {
                let r = try await c.rollback(s, files: files)
                onText(r.text)
                if !r.skipped.isEmpty { c.error = String(localized: "\(r.skipped.count) files were not put back: \(r.skipped.joined(separator: ", "))") }
                else if r.attachments > 0 { c.error = String(localized: "Only the text came back: add the images or files of that message again.") }
                dismiss()
            } catch { c.error = String(localized: "Rollback failed: \(userText(error))") }
        }
    }
}

/// Redo the rolled-back turn: a new chat from just before the rollback, with the same messages and context; "Chat and
/// files" also puts the files back. The rolled-back chat stays as it is.
struct RedoSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let marker: Int
    @State private var files: [(path: String, action: String, changed: Bool)]?
    @State private var checked = false
    @State private var overwrite = false
    var body: some View {
        let changed = files?.filter(\.changed).count ?? 0
        NavigationStack {
            Form {
                Section { Text("Starts a new chat from just before the rollback, with the same messages and context. This chat stays as it is.").foregroundStyle(.secondary) }
                Section {
                    Button("Chat only") { go(files: false) }
                    if !checked { HStack { ProgressView(); Text("Checking the project files…") }.foregroundStyle(.secondary) }
                    else if let files, !files.isEmpty {
                        Button("Chat and files") { go(files: true) }
                        Text("Also put \(files.count) files back as they were before the rollback:").font(.footnote)
                        ForEach(files.prefix(20), id: \.path) { f in
                            VStack(alignment: .leading, spacing: 2) {
                                Label(f.path, systemImage: f.action == "delete" ? "trash" : f.action == "create" ? "plus" : "arrow.uturn.forward").font(.caption.monospaced()).lineLimit(1)
                                if f.changed { Text("changed since the rollback").font(.caption2).foregroundStyle(.orange) }
                            }
                        }
                        if changed > 0 { Toggle("Also overwrite changed files", isOn: $overwrite).font(.footnote) }
                    } else { Text(files == nil ? "The rollback did not change files." : "The files are already as they were before the rollback.").font(.footnote).foregroundStyle(.secondary) }
                }
            }
            .disabled(c.redoing)
            .navigationTitle("Redo").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                if c.redoing { ToolbarItem(placement: .principal) { ProgressView() } }
            }
            .task { files = try? await c.redoPreview(marker); checked = true }
        }
        .presentationDetents([.medium, .large])
    }
    private func go(files: Bool) {
        guard !c.redoing else { return }
        let overwrite = overwrite
        Task {
            do {
                let kept = try await c.redo(marker, files: files, overwrite: overwrite)
                if !kept.isEmpty { c.error = String(localized: "\(kept.count) file(s) were kept as they are: \(kept.joined(separator: ", "))") }
                dismiss()
            } catch { c.error = String(localized: "Redo failed: \(userText(error))") }
        }
    }
}

/// Project memory (Composer Plus on the Mac): the saved notes by project, and a change in the user's own words. The Mac's
/// default model proposes the changes; nothing is saved before Apply. Opens on the chat's own project when it has notes.
struct MemorySheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let cwd: String
    @StateObject private var m: MemoryEditor
    /// "all", "global" or a project id.
    @State private var pick = "all"
    @State private var picked = false
    /// The searchable Show sheet (all notes, global memory, one project).
    @State private var picking = false
    @State private var filter = ""
    @State private var text = ""
    @State private var copySearch = ""
    /// Case and accents ignored, as Project search in a new chat.
    private func folded(_ s: String) -> String { s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil) }
    init(cwd: String) {
        self.cwd = cwd
        _m = StateObject(wrappedValue: MemoryEditor(call: { _ in [:] }))
    }
    private var groups: [MemoryGroup] {
        pick == "all" ? m.projects + [m.global] : pick == "global" ? [m.global] : m.projects.filter { $0.id == pick }
    }
    private var total: Int { m.projects.reduce(0) { $0 + $1.count } + m.global.count }
    /// The Show row's choice with its count (the labels of the old Picker).
    private var scopeName: String {
        if pick == "all" { return String(localized: "All notes (\(total))") }
        if pick == "global" { return String(localized: "Global memory (\(m.global.count))") }
        return m.projects.first { $0.id == pick }.map { "\($0.name) (\($0.count))" } ?? String(localized: "All notes (\(total))")
    }
    private func shown(_ n: MemoryNote) -> Bool {
        let words = filter.lowercased().split(separator: " ")
        return words.allSatisfy { n.text.lowercased().contains($0) }
    }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    // A button, not a Picker menu: the project list can be long and a menu has no search (2026-12-07).
                    Button { picking = true } label: {
                        HStack { Text("Show"); Spacer(); Text(scopeName).foregroundStyle(.secondary) }
                    }
                    .disabled(m.busy != nil)
                    .onChange(of: pick) { _, p in
                        m.discard(); m.closeHistory(); m.exportDiscard(); m.cancelCopy()
                        if c.plus.contains("memory-stale") { Task { await m.checkStale(p == "all" || p == "global" ? nil : p) } }
                    }
                }
                ForEach(groups) { g in
                    let notes = g.notes.filter(shown)
                    if !notes.isEmpty || pick != "all" {
                        Section {
                            if notes.isEmpty { Text(filter.isEmpty ? "No notes saved yet." : "No note matches the filter.").foregroundStyle(.secondary) }
                            ForEach(notes) { n in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(n.text).font(.subheadline)
                                    let meta = [n.topic.map { String(localized: "Topic: \($0)") }, n.added].compactMap { $0 }.joined(separator: " · ")
                                    if !meta.isEmpty { Text(meta).font(.caption2).foregroundStyle(.secondary) }
                                    if g.id == m.staleProject, let miss = m.stale[MemoryEditor.staleKey(n.topic, n.text)] {
                                        Text("⚠ " + miss.joined(separator: " · ")).font(.caption2).foregroundStyle(.orange)
                                    }
                                    // Memory note source link: the chat opens at the message that the note came from.
                                    if let sid = n.sourceSession {
                                        Button { dismiss(); c.openMessage(sid, seq: n.sourceSeq ?? 0) } label: { Label("Source", systemImage: "arrow.up.forward.square").font(.caption) }
                                            .buttonStyle(.borderless)
                                    }
                                }
                                .textSelection(.enabled)
                            }
                        } header: {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(g.id == "global" ? String(localized: "Global memory") : g.name)
                                if let p = g.path { Text(p).font(.caption2).textCase(nil).lineLimit(1).truncationMode(.middle) }
                            }
                        }
                    }
                }
                if m.loaded && total == 0 { Text("No notes saved yet.").foregroundStyle(.secondary) }
                if c.plus.contains("memory-copy"), pick != "all" {
                    Section {
                        if m.copyFrom == pick {
                            Text(m.copyPicked.isEmpty ? String(localized: "Pick the notes to copy.") : String(localized: "\(m.copyPicked.count) note(s) picked. Select the project to copy them to.")).font(.footnote)
                            ForEach(groups.flatMap(\.notes)) { n in
                                Button { m.pick(n) } label: {
                                    Label(n.text, systemImage: m.copyPicked.contains(n) ? "checkmark.circle.fill" : "circle").font(.subheadline)
                                }
                                .disabled(m.busy != nil)
                            }
                            TextField("Search projects", text: $copySearch).textInputAutocapitalization(.never).autocorrectionDisabled()
                            ForEach(m.copyTargets.filter { copySearch.isEmpty || folded($0.title + " " + $0.path).contains(folded(copySearch)) }) { p in
                                Button { Task { await m.copy(to: p) } } label: {
                                    VStack(alignment: .leading, spacing: 2) { Text(p.title); Text(p.path).font(.caption2).foregroundStyle(.secondary).lineLimit(1).truncationMode(.middle) }
                                }
                                .disabled(m.busy != nil || m.copyPicked.isEmpty)
                            }
                            Button("Discard", role: .destructive) { m.cancelCopy() }.disabled(m.busy != nil)
                        } else {
                            Button { Task { await m.startCopy(pick) } } label: { Label("Copy to project", systemImage: "doc.on.doc") }.disabled(m.busy != nil)
                            if let d = m.copied { Text("Copied \(d.count) note(s) to \(d.to); \(d.skipped) were already there.").font(.footnote).foregroundStyle(.secondary) }
                        }
                    } header: { Text("Copy notes to another project") }
                }
                if c.plus.contains("memory-export"), pick != "all", pick != "global" {
                    Section {
                        if let e = m.exported, e.project == pick {
                            Text(e.id == nil ? String(localized: "AGENTS.md already has these notes.") : e.created ? String(localized: "The project has no AGENTS.md: this makes it.") : String(localized: "Check the change to AGENTS.md, then write it.")).font(.footnote)
                            if e.id != nil {
                                Button("Write AGENTS.md") { Task { await m.exportApply() } }.bold().disabled(m.busy != nil)
                                ScrollView(.horizontal) { PatchLines(patch: e.patch, truncated: e.truncated) }
                            }
                            Button("Discard", role: .destructive) { m.exportDiscard() }.disabled(m.busy != nil)
                        } else {
                            Button { Task { await m.exportPreview(pick) } } label: { Label("Export to AGENTS.md", systemImage: "square.and.arrow.down.on.square") }.disabled(m.busy != nil)
                            if m.exportDone { Text("AGENTS.md was written.").font(.footnote).foregroundStyle(.secondary) }
                        }
                    }
                }
                if c.plus.contains("memory-history"), pick != "all" {
                    Section {
                        if m.historyScope != pick {
                            Button { Task { await m.openHistory(pick) } } label: { Label("History", systemImage: "clock.arrow.circlepath") }.disabled(m.busy != nil)
                        } else {
                            if m.versions.isEmpty { Text("No earlier version yet. A version is kept before each save.").font(.footnote).foregroundStyle(.secondary) }
                            ForEach(m.versions) { v in
                                Button { Task { await m.open(version: v.id) } } label: {
                                    HStack {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(Date(timeIntervalSince1970: v.time / 1000), format: .dateTime.day().month().year().hour().minute()).font(.subheadline)
                                            Text("Before a change by \(memoryActor(v.actor))").font(.caption2).foregroundStyle(.secondary)
                                        }
                                        Spacer()
                                        if m.openVersion?.id == v.id { Image(systemName: "checkmark").foregroundStyle(.tint) }
                                    }
                                }
                                .disabled(m.busy != nil)
                            }
                            if let v = m.openVersion {
                                Button("Restore") { Task { await m.restore() } }.bold().disabled(m.busy != nil || v.patch.isEmpty)
                                ScrollView(.horizontal) { PatchLines(patch: v.patch, truncated: v.truncated) }
                            }
                            if m.restored { Text("Version restored. The notes before it are kept as a new version.").font(.footnote).foregroundStyle(.secondary) }
                            Button("Close history") { m.closeHistory() }.disabled(m.busy != nil)
                        }
                    } header: { Text("Memory versions") }
                }
                if let p = m.preview {
                    Section {
                        Text(p.note.isEmpty ? (p.changes.isEmpty ? String(localized: "The model proposes no change.") : String(localized: "Check these \(p.changes.count) change(s), then apply them.")) : p.note).font(.footnote)
                        ForEach(p.changes) { ch in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(ch.op == "add" ? "Add" : ch.op == "edit" ? "Change" : "Remove").font(.caption.bold())
                                    .foregroundStyle(ch.op == "add" ? Color.green : ch.op == "edit" ? Color.blue : Color.red)
                                if let b = ch.before { Text(b).strikethrough().foregroundStyle(.secondary).font(.subheadline) }
                                if let t = ch.text { Text(t).font(.subheadline) }
                                Text(verbatim: [ch.place, ch.topic].compactMap { $0 }.joined(separator: " · ")).font(.caption2).foregroundStyle(.secondary)
                            }
                        }
                        if p.skipped > 0 { Text("\(p.skipped) proposed change(s) were left out: they named no note, or looked like a key or password.").font(.caption).foregroundStyle(.orange) }
                        if p.hidden > 0 { Text("\(p.hidden) note(s) did not fit in the request and cannot change now. Select one project.").font(.caption).foregroundStyle(.orange) }
                        if p.id != nil {
                            Button("Apply") { Task { if await m.apply() { text = "" } } }.bold().disabled(m.busy != nil)
                            Button("Discard", role: .destructive) { m.discard() }.disabled(m.busy != nil)
                        }
                    } header: { Text("Proposed changes") }
                }
            }
            .searchable(text: $filter, prompt: "Filter notes")
            .safeAreaInset(edge: .bottom) {
                VStack(alignment: .leading, spacing: 6) {
                    if let b = m.busy { HStack(spacing: 8) { ProgressView(); Text(b == "apply" ? "Saving the changes…" : b == "restore" ? "Restoring the version…" : b == "export" ? "Working on AGENTS.md…" : b == "copy" ? "Copying the notes…" : "The model prepares the changes…") }.font(.footnote).foregroundStyle(.secondary) }
                    else if let n = m.applied { Text("Saved \(n) change(s).").font(.footnote).foregroundStyle(.secondary) }
                    if let f = m.failed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
                    HStack(alignment: .bottom) {
                        TextField(pick == "all" ? "Describe what to change" : "Describe what to change in this memory", text: $text, axis: .vertical)
                            .lineLimit(1...5).textFieldStyle(.roundedBorder).submitLabel(.send)
                            .onChange(of: text) { _, v in if v.count > 2000 { text = String(v.prefix(2000)) } }
                            .onSubmit { send() }
                            .disabled(m.busy != nil)
                        Button { send() } label: { Image(systemName: "sparkles").font(.title3) }
                            .disabled(m.busy != nil || text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                            .accessibilityLabel("Preview changes")
                    }
                    Text("The Mac's default model prepares the changes. Nothing is saved until you apply them.").font(.caption2).foregroundStyle(.secondary)
                }
                .padding(.horizontal).padding(.vertical, 8).background(.bar)
            }
            .navigationTitle("Project memory").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .task {
                m.bind { [c] body in try await c.plusCall("memory-edit", body: body, wait: body == nil ? nil : 150) }
                m.bindStale { [c] project in try await c.plusCall("memory-stale", query: ["project": project]) }
                m.bindCopy { [c] body in try await c.plusCall("memory-copy", body: body, wait: body == nil ? nil : 60) }
                m.bindExport { [c] body in try await c.plusCall("memory-export", body: body, wait: 60) }
                m.bindHistory { [c] query, body in try await c.plusCall("memory-history", query: query, body: body, wait: body == nil ? nil : 60) }
                await m.load()
                // The chat's own project first, when it has notes.
                if !picked, let p = m.projects.first(where: { $0.path == cwd }) { pick = p.id; if c.plus.contains("memory-stale") { await m.checkStale(p.id) } }
                picked = true
            }
            .sheet(isPresented: $picking) { MemoryScopeSheet(projects: m.projects, global: m.global.count, total: total, pick: $pick) }
        }
    }
    /// Return and the button both go through the editor, which refuses a second ask while one runs.
    private func send() { let t = text; Task { await m.ask(pick == "all" ? nil : pick, t) } }
}

/// The Show choice of Project memory, searchable: all notes, the global memory or one project (the old Picker menu had
/// no search, and the project list can be long).
struct MemoryScopeSheet: View {
    let projects: [MemoryGroup]
    let global: Int
    let total: Int
    @Binding var pick: String
    @Environment(\.dismiss) private var dismiss
    @State private var q = ""
    var body: some View {
        let shown = q.isEmpty ? projects : projects.filter { searchHit(q, $0.name) }
        NavigationStack {
            List {
                row("all", String(localized: "All notes (\(total))"), "tray.full")
                row("global", String(localized: "Global memory (\(global))"), "globe")
                Section {
                    ForEach(shown) { p in row(p.id, "\(p.name) (\(p.count))", "folder") }
                } header: { Text("Projects") }
                if shown.isEmpty { ContentUnavailableView.search(text: q) }
            }
            .searchable(text: $q, prompt: "Search projects")
            .navigationTitle("Show").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
    private func row(_ id: String, _ title: String, _ icon: String) -> some View {
        Button { pick = id; dismiss() } label: {
            HStack {
                Label(title, systemImage: icon).foregroundStyle(.primary)
                Spacer()
                if pick == id { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
            }
        }
    }
}

/// Who changed the memory after a version (the journal actor).
func memoryActor(_ a: String) -> String {
    switch a {
    case "agent": return String(localized: "the agent")
    case "review": return String(localized: "the review after a turn")
    case "editor": return String(localized: "Project memory")
    case "restore": return String(localized: "a restore")
    case "copy": return String(localized: "a copy from another project")
    case "suggest": return String(localized: "a suggestion")
    default: return String(localized: "another change")
    }
}

/// Continue in a new chat (Composer Plus on the Mac): the Mac writes a handoff note from this chat; the user edits it;
/// Start new chat makes a new chat in the same project with the note and a link to this chat, and the phone opens it.
struct HandoffSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @StateObject private var h = HandoffEditor(call: { _ in [:] })
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Handoff note", text: $h.note, axis: .vertical)
                        .lineLimit(8...30).font(.callout).disabled(h.busy != nil)
                        .onChange(of: h.note) { _, v in if v.utf16.count > 12000 { h.note = String(v.prefix(12000)) } }
                } footer: { Text("Check the note before you start: the new chat knows only the note and the linked chat.") }
                if let b = h.busy { HStack(spacing: 8) { ProgressView(); Text(b == "start" ? "Starting the new chat…" : "Writing the handoff note…") }.font(.footnote).foregroundStyle(.secondary) }
                if let f = h.failed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
                Section {
                    Button("Start new chat") { Task { if let id = await h.start(sessionId) { dismiss(); c.open(id) } } }
                        .bold().disabled(h.busy != nil || h.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    Button("Write again") { Task { await h.write(sessionId) } }.disabled(h.busy != nil)
                }
            }
            .navigationTitle("Continue in a new chat").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(h.busy == "start") } }
            .interactiveDismissDisabled(h.busy == "start")
            .task {
                // The note is a model call on the Mac; a start must run to its end there (the gateway never stops it).
                h.bind { [c] body in try await c.plusCall("handoff", body: body, wait: 190) }
                if h.note.isEmpty { await h.write(sessionId) }
            }
        }
    }
}

/// Report a Composer Plus issue (Composer Plus on the Mac): pick a type, describe it; the Mac's default model writes an
/// English draft; the user edits it; Open issue runs the Mac's own gh in the Composer Plus repository.
struct IssueReportSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    @StateObject private var r = IssueReporter(call: { _ in [:] })
    private let names: [String: LocalizedStringKey] = ["bug": "Bug", "feature": "Feature request", "improvement": "Improvement", "translation": "Translation", "question": "Question"]
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Issue type", selection: $r.kind) { ForEach(IssueReporter.kinds, id: \.self) { Text(names[$0] ?? "").tag($0) } }
                        .disabled(r.busy != nil)
                    TextField("What happened, or what do you want?", text: $r.text, axis: .vertical)
                        .lineLimit(4...12).disabled(r.busy != nil)
                        .onChange(of: r.text) { _, v in if v.count > 4000 { r.text = String(v.prefix(4000)) } }
                } footer: { Text("The issue is public on GitHub. Do not write keys, passwords or private paths.") }
                Section { Button(r.title.isEmpty ? "Write draft" : "Write again") { Task { await r.draft() } }
                    .disabled(r.busy != nil || r.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
                if !r.title.isEmpty || !r.body.isEmpty {
                    Section {
                        TextField("Title", text: $r.title, axis: .vertical).lineLimit(1...3).disabled(r.busy != nil)
                        TextField("Description (Markdown)", text: $r.body, axis: .vertical).lineLimit(6...30).font(.callout.monospaced()).disabled(r.busy != nil)
                    } footer: { Text("Check the draft: it opens as you see it, in furkancak1r/dsh-composer-plus, with the gh login of your Mac.") }
                    Section { Button("Open issue") { Task { await r.open() } }.bold()
                        .disabled(r.busy != nil || r.title.trimmingCharacters(in: .whitespaces).isEmpty || r.body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
                }
                if let b = r.busy { HStack(spacing: 8) { ProgressView(); Text(b == "open" ? "Opening the issue on GitHub…" : "Writing the draft…") }.font(.footnote).foregroundStyle(.secondary) }
                if let n = r.issueNumber, let u = r.issueURL { Section { Text("Issue #\(n) is open."); Link("View on GitHub", destination: u) } }
                if let f = r.failed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
            }
            .navigationTitle("Report a Composer Plus issue").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() }.disabled(r.busy == "open") } }
            .interactiveDismissDisabled(r.busy == "open")
            // The draft is a model call on the Mac; an open runs gh there (at most 60 s) and must run to its end.
            .task { r.bind { [c] body in try await c.plusCall("issue-report", body: body, wait: body["open"] == nil ? 190 : 75) } }
        }
    }
}

/// Suggest for memory (Composer Plus on the Mac): the chat's model on the Mac suggests notes from this chat (one model call
/// when the sheet opens or on Ask again); Accept saves one note with this chat as its source, Reject only hides it here.
struct MemorySuggestSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @StateObject private var s = MemorySuggester(call: { _ in [:] })
    var body: some View {
        NavigationStack {
            List {
                if s.busy == "ask" { HStack(spacing: 8) { ProgressView(); Text("The chat’s model reads the chat…") }.font(.footnote).foregroundStyle(.secondary) }
                else if s.asked, s.failed == nil, s.items.isEmpty { Text("The model found nothing new worth keeping.").font(.footnote).foregroundStyle(.secondary) }
                ForEach(s.items) { x in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(verbatim: x.text).strikethrough(x.state == "rejected").foregroundStyle(x.state == "rejected" ? .secondary : .primary)
                        let meta = [x.global ? String(localized: "Global memory") : nil, x.topic.map { String(localized: "Topic: \($0)") }, x.why.isEmpty ? nil : x.why].compactMap { $0 }.joined(separator: " · ")
                        if !meta.isEmpty { Text(verbatim: meta).font(.caption).foregroundStyle(.secondary) }
                        switch x.state {
                        case "saved": Label("Saved", systemImage: "checkmark.circle.fill").font(.caption).foregroundStyle(.green)
                        case "rejected": Text("Rejected").font(.caption).foregroundStyle(.secondary)
                        default:
                            HStack {
                                Button("Reject") { s.reject(x.id) }.buttonStyle(.bordered).disabled(s.busy != nil)
                                Button("Accept") { Task { await s.accept(x.id) } }.buttonStyle(.borderedProminent).disabled(s.busy != nil)
                                if x.state == "saving" { ProgressView() }
                            }.font(.callout)
                        }
                    }
                    .padding(.vertical, 2)
                }
                if s.skipped > 0 { Text("\(s.skipped) suggestion(s) were left out: already saved, too long, or looked like a key or password.").font(.footnote).foregroundStyle(.orange) }
                if let f = s.failed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
                if s.asked, s.busy == nil { Button("Ask again") { Task { await s.ask(sessionId) } } }
            }
            .navigationTitle("Suggest for memory").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
            .task {
                // A model call on the Mac; an Accept must run to its end there (the gateway never stops it).
                s.bind { [c] body in try await c.plusCall("memory-suggest", body: body, wait: body["accept"] == nil ? 190 : 60) }
                if !s.asked { await s.ask(sessionId) }
            }
        }
    }
}

/// Side chat (Composer Plus on the Mac): a question for a read-only copy of this chat; the chat goes on working. The phone
/// opens the side chat. One start at a time (`c.sideBusy`).
struct SideChatSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @State private var question = ""
    @FocusState private var focused: Bool
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Your side question", text: $question, axis: .vertical).lineLimit(3...12).focused($focused)
                        .onChange(of: question) { _, v in if v.utf16.count > 8000 { question = String(v.prefix(8000)) } }
                } footer: { Text("A copy of this chat answers in read-only mode. This chat goes on working. In the side chat, Bring back puts the answer into this chat's message field.") }
                if c.sideBusy { HStack(spacing: 8) { ProgressView(); Text("Starting the side chat…") }.font(.footnote).foregroundStyle(.secondary) }
                Section {
                    Button("Ask") { Task { if await c.startSide(sessionId, question) != nil { dismiss() } } }
                        .bold().disabled(c.sideBusy || question.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .navigationTitle("Side chat").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(c.sideBusy) } }
            .interactiveDismissDisabled(c.sideBusy)
            .onAppear { focused = true }
        }
    }
}

/// Context breakdown (Composer Plus on the Mac): what fills this chat's model context now, by part, with estimated
/// tokens and the share of the context window. Read-only; a pull refreshes it.
struct ContextSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @State private var data: (parts: [ContextPart], total: Int, window: Int?, model: String?)?
    @State private var failed: String?
    private static let names: [String: LocalizedStringKey] = ["system": "System prompt", "instructions": "Project instructions", "skills": "Skills", "user": "Your messages",
        "replies": "Agent replies and tool calls", "tools": "Tool results", "mcp": "MCP results", "definitions": "Tool definitions", "summary": "Compact summary",
        "notes": "Other context notes", "rollback": "Rollback markers"]
    private func share(_ n: Int) -> Double { let base = data?.window ?? data?.total ?? 0; return base > 0 ? min(1, Double(n) / Double(base)) : 0 }
    var body: some View {
        NavigationStack {
            List {
                if let d = data {
                    Section {
                        ProgressView(value: share(d.total)) {
                            if let w = d.window { Text("\(d.total) of \(w) tokens") } else { Text("\(d.total) tokens") }
                        }
                        if let m = d.model { Text("Model: \(m)").font(.caption).foregroundStyle(.secondary) }
                    } footer: { Text("Estimates with dsh's own rule (about 4 characters per token); the model's own count can differ.") }
                    ForEach(d.parts) { p in
                        DisclosureGroup {
                            ForEach(p.labels, id: \.label) { l in HStack { Text(verbatim: l.label).font(.caption.monospaced()); Spacer(); Text(verbatim: "\(l.tokens)").font(.caption).foregroundStyle(.secondary) } }
                        } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                HStack { Text(Self.names[p.id] ?? LocalizedStringKey(p.id)); Spacer(); Text(verbatim: "\(p.tokens) · \(String(format: "%.1f", share(p.tokens) * 100))%").font(.callout.monospacedDigit()) }
                                ProgressView(value: share(p.tokens))
                            }
                        }
                        .disabled(p.labels.isEmpty)
                    }
                } else if failed == nil { HStack(spacing: 8) { ProgressView(); Text("Reading the chat…") } }
                if let f = failed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
            }
            .refreshable { await load() }
            .navigationTitle("Context").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .task { await load() }
        }
    }
    private func load() async {
        do { data = contextParts(try await c.plusCall("context", query: ["sessionId": sessionId])); failed = nil }
        catch { failed = userText(error) }
    }
}

/// The column names of the task board, as on the Mac.
func boardStatusName(_ s: String) -> String {
    switch s {
    case "doing": return String(localized: "Doing")
    case "review": return String(localized: "Review")
    case "done": return String(localized: "Done")
    default: return s
    }
}

/// Task board (Composer Plus on the Mac): the DSH chats as a kanban board, with their live state. The segmented control
/// picks a column. A tap on a card opens its chat; a tap on a waiting card opens its question or approval. + starts a new
/// chat with a prompt (the Mac names it and AI writes the tags). In Done, a swipe takes one card off the board; the ⋯ menu
/// has Clear all (it asks first; unread cards stay) and Removed (Put back). Undo shows for 8 s after a removal. No chat is
/// deleted. The sheet reads the tags again every 5 s while it is open.
struct BoardSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    @StateObject private var b = TaskBoard { _, _ in [:] }
    /// The column that the user picked; nil until then (the board opens on Review when a chat waits, else Doing).
    @State private var column: String?
    @State private var project: String
    @State private var picking = false
    /// The open Clear all question: the read Done cards at the tap.
    @State private var clearing: BoardClearAsk?
    @State private var showRemoved = false
    /// Recently finished under Done: open or closed (kept on this phone, as on the Mac), and how many read cards it shows.
    @AppStorage("boardRecentDone") private var recentOpen = false
    @State private var recentShown = 10
    init(project: String) { _project = State(initialValue: project) }
    private var ready: Bool { b.loaded && !b.off && !b.missing }
    private var view: (projects: [BoardProject], columns: [(status: String, cards: [BoardCard])], removed: [BoardCard]) {
        boardColumns(sessions: c.sessions, workspaces: c.workspaces, archived: Set(c.archived), waiting: Set(c.prompts.compactMap(\.agentId)),
                     finished: c.finished, meta: b.meta, task: c.boardTask, hidden: b.shownHidden, project: project)
    }
    private var projectName: String { project == "all" ? String(localized: "All projects") : view.projects.first { $0.id == project }?.name ?? String(localized: "All projects") }
    var body: some View {
        let v = view
        NavigationStack {
            List {
                if b.missing { Text("Composer Plus on your Mac has no task board. Update it on the Mac.").foregroundStyle(.secondary) }
                else if b.off { Text("Task board is off. Switch it on in Settings → Composer Plus on your Mac.").foregroundStyle(.secondary) }
                else if b.loaded {
                    let shown = boardStartColumn(v.columns, current: column)
                    let all = v.columns.first { $0.status == shown }?.cards ?? []
                    // Done: the unread cards; a card that you read leaves them for Recently finished (a row that opens it).
                    let split = boardDoneSplit(all, shown: recentShown)
                    let cards = shown == "done" ? split.unread : all
                    if cards.isEmpty, shown != "done" || split.recentCount == 0 { Text("No chats here.").foregroundStyle(.secondary) }
                    // Done: a swipe (or the VoiceOver action) takes the card off the board. Only with a Mac that keeps the list.
                    let canHide = shown == "done" && b.hidden != nil
                    ForEach(cards.prefix(100)) { card in cardRow(card, canHide: canHide) }
                    if shown == "done", split.recentCount > 0 {
                        Button { recentOpen.toggle(); recentShown = 10 } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "chevron.right").imageScale(.small).rotationEffect(.degrees(recentOpen ? 90 : 0))
                                Text("Recently finished (\(split.recentCount))")
                            }
                            .font(.footnote).foregroundStyle(.secondary)
                        }
                        .accessibilityValue(Text(recentOpen ? "Open" : "Closed"))
                        if recentOpen {
                            ForEach(split.recent) { card in cardRow(card, canHide: canHide) }
                            if split.recentCount > split.recent.count {
                                Button("Show \(split.recentCount - split.recent.count) older") { recentShown = split.recentCount }.font(.footnote)
                            }
                        }
                    }
                    if canHide, !v.removed.isEmpty {
                        Button("Removed (\(v.removed.count))") { showRemoved = true }.font(.footnote)
                    }
                    if let f = b.hideFailed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
                } else if b.readFailed == nil { HStack(spacing: 8) { ProgressView(); Text("Loading the board…") } }
                if let f = b.readFailed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
            }
            .safeAreaInset(edge: .top) {
                if ready {
                    Picker("Column", selection: Binding(get: { boardStartColumn(v.columns, current: column) }, set: { column = $0 })) {
                        // Done counts its unread cards, as on the Mac (the read ones are in Recently finished).
                        ForEach(v.columns, id: \.status) { col in Text(verbatim: "\(boardStatusName(col.status)) \(col.status == "done" ? boardDoneSplit(col.cards).unread.count : col.cards.count)").tag(col.status) }
                    }
                    .pickerStyle(.segmented).padding(.horizontal).padding(.vertical, 8).background(.bar)
                }
            }
            .safeAreaInset(edge: .bottom) {
                // Undo after a removal (8 s).
                if let ids = b.undo {
                    HStack(spacing: 12) {
                        Text("\(ids.count) card(s) removed from the board.").font(.footnote).lineLimit(2)
                        Spacer(minLength: 0)
                        Button("Undo") { Task { await b.undoLast() } }.font(.footnote.weight(.semibold)).disabled(b.changing)
                    }
                    .padding(.horizontal, 16).padding(.vertical, 12).background(.bar)
                }
            }
            .refreshable { await b.load() }
            .navigationTitle("Task board").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) { projectMenu(v.projects) }
                ToolbarItem(placement: .topBarLeading) {
                    // New task: the board closes and a new chat opens in the project (photos, files and commands as in any
                    // chat); after its first message the board opens again.
                    Button { let p = project; dismiss(); c.run { try await c.boardNewTask(project: p) } } label: { Image(systemName: "plus") }
                        .disabled(!ready || c.boardOpening)
                        .accessibilityLabel("New task")
                }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
                // ⋯: Clear all (it asks first) and Removed. Only with a Mac that keeps the list.
                if ready, b.hidden != nil {
                    ToolbarItem(placement: .topBarTrailing) {
                        let done = v.columns.first { $0.status == "done" }?.cards ?? []
                        let ids = boardClearIds(done)
                        Menu {
                            // Clear all takes the cards of Recently finished (the read ones); unread cards stay.
                            Button { clearing = BoardClearAsk(ids: ids, unread: done.count - ids.count, project: project == "all" ? nil : projectName) } label: { Label("Clear all", systemImage: "eye.slash") }
                                .disabled(ids.isEmpty || b.changing)
                            Button { showRemoved = true } label: { Label("Removed (\(v.removed.count))", systemImage: "tray") }
                        } label: { Image(systemName: "ellipsis.circle") }
                        .accessibilityLabel("More")
                    }
                }
            }
            .confirmationDialog("Clear all?", isPresented: Binding(get: { clearing != nil }, set: { if !$0 { clearing = nil } }), titleVisibility: .visible, presenting: clearing) { ask in
                Button("Clear all") { clearing = nil; Task { await b.hide(ask.ids) } }
                Button("Cancel", role: .cancel) { clearing = nil }
            } message: { ask in Text(verbatim: ask.message) }
            .sheet(isPresented: $showRemoved) { BoardRemovedSheet(b: b, cards: v.removed, all: project == "all").presentationDetents([.medium, .large]) }
            // The column is fixed once the board shows (a chat that starts to wait later does not move the view).
            .onChange(of: ready, initial: true) { _, r in if r, column == nil { column = boardStartColumn(view.columns) } }
            .sheet(isPresented: $picking) { BoardProjectSheet(projects: v.projects, project: $project).presentationDetents([.medium, .large]) }
            .task {
                b.bind { [c] query, body in try await c.plusCall("board-chats", query: query, body: body) }
                // An older Mac's gateway has no board-progress (403 to each read): then no progress line.
                if c.plus.contains("board-progress") { b.bindProgress { [c] id in try await c.plusCall("board-progress", query: ["sessionId": id]) } }
                while !Task.isCancelled {
                    await b.load()
                    // The progress line of the running cards (the Mac's setting picks Fast or AI summary).
                    await b.loadProgress(view.columns.first { $0.status == "doing" }?.cards.map(\.id) ?? [])
                    try? await Task.sleep(for: .seconds(5))
                }
            }
        }
    }
    /// A card: a tap opens it; in Done, a swipe takes it off the board (not red: no chat is deleted).
    private func cardRow(_ card: BoardCard, canHide: Bool) -> some View {
        Button { tap(card) } label: { BoardCardRow(card: card, progress: b.progress[card.id]) }
            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                if canHide {
                    Button { Task { await b.hide([card.id]) } } label: { Label("Remove from the board", systemImage: "eye.slash") }
                        .tint(.gray).disabled(b.changing)
                }
            }
    }
    /// A waiting chat opens its question or approval (the same sheet as everywhere in the app); another chat opens.
    private func tap(_ card: BoardCard) {
        if card.state == "waiting", let i = c.prompts.firstIndex(where: { $0.agentId == card.id }) {
            if i > 0 { c.prompts.insert(c.prompts.remove(at: i), at: 0) }
            return
        }
        dismiss(); c.open(card.id)
    }
    /// The title, and under it the shown project: a tap opens the project list (search, Active in the last 2 hours).
    private func projectMenu(_ projects: [BoardProject]) -> some View {
        Button { picking = true } label: {
            VStack(spacing: 0) {
                Text("Task board").font(.headline).foregroundStyle(.primary)
                HStack(spacing: 3) { Text(verbatim: projectName).lineLimit(1); Image(systemName: "chevron.down").imageScale(.small) }
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .disabled(!ready)
        .accessibilityLabel(Text("Task board, project: \(projectName)"))
    }
}

/// The Clear all question: the read Done cards at the tap, the unread ones that stay, the shown project (nil: all).
struct BoardClearAsk {
    let ids: [String]; let unread: Int; let project: String?
    var message: String {
        let n = ids.count
        var out = project.map { String(localized: "\(n) finished card(s) of \($0) leave the board.") } ?? String(localized: "\(n) finished card(s) of all projects leave the board.")
        if unread > 0 { out += " " + String(localized: "\(unread) unread card(s) stay.") }
        return out + " " + String(localized: "The chats stay in DSH. Undo or Removed brings the cards back.")
    }
}

/// Removed: the cards of the shown project that are off the board (newest first, at most 100); Put back shows a card in
/// Done again. The chats were never changed.
struct BoardRemovedSheet: View {
    @ObservedObject var b: TaskBoard
    let cards: [BoardCard]
    let all: Bool
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section {
                    if cards.isEmpty { Text("No cards are off the board.").foregroundStyle(.secondary) }
                    ForEach(cards.prefix(100)) { card in
                        HStack(spacing: 8) {
                            BoardCardRow(card: BoardCard(id: card.id, title: card.title, prompt: card.prompt, tags: card.tags, project: all ? card.project : nil, updated: card.updated, state: "read"))
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Button("Put back") { Task { await b.unhide([card.id]) } }
                                .buttonStyle(.bordered).controlSize(.small).disabled(b.changing)
                                .accessibilityLabel(Text("Put back: \(card.title)"))
                        }
                    }
                    if let f = b.hideFailed { Text("Failed: \(f)").font(.footnote).foregroundStyle(.red) }
                } footer: { Text("These chats stay in DSH. Put back shows a card in Done again.") }
            }
            .navigationTitle("Removed").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
    }
}

/// The board's projects: a search box and "Active in the last 2 hours" (kept on this phone). A tap picks "All projects" or
/// one project.
struct BoardProjectSheet: View {
    let projects: [BoardProject]
    @Binding var project: String
    @AppStorage("boardRecentProjects") private var recentOnly = false
    @State private var query = ""
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        let shown = boardProjectList(projects, query: query, recentOnly: recentOnly)
        NavigationStack {
            List {
                Section {
                    Toggle("Active in the last 2 hours", isOn: $recentOnly)
                }
                Section {
                    if query.isEmpty { row("all", String(localized: "All projects")) }
                    ForEach(shown) { p in row(p.id, p.name, waiting: p.waiting) }
                    if shown.isEmpty { Text("No matching project").foregroundStyle(.secondary) }
                }
            }
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search projects")
            .navigationTitle("Project").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
    }
    /// A project row: the name (a long one on two lines) and an orange dot while a chat of it waits for you.
    private func row(_ id: String, _ name: String, waiting: Bool = false) -> some View {
        Button { project = id; dismiss() } label: {
            HStack {
                Text(verbatim: name).foregroundStyle(.primary).lineLimit(2)
                if waiting { Circle().fill(.orange).frame(width: 8, height: 8).accessibilityLabel(Text("Waiting for you")) }
                Spacer(minLength: 0)
                if project == id { Image(systemName: "checkmark").foregroundStyle(.tint) }
            }
        }
        .accessibilityAddTraits(project == id ? .isSelected : [])
    }
}

/// A card of the task board: the live dot (orange: waits for you, blue: running, green: finished and not read), the
/// title, the prompt, the project and the tags.
struct BoardCardRow: View {
    let card: BoardCard
    /// A running card: what it does now (the Mac's Progress on hover setting: Fast or AI summary).
    var progress: String? = nil
    private var dot: Color? { card.state == "waiting" ? .orange : card.state == "running" ? .blue : card.state == "unread" ? .green : nil }
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                if let dot { Circle().fill(dot).frame(width: 8, height: 8) }
                Text(verbatim: card.title).font(.subheadline.weight(.semibold)).foregroundStyle(.primary).multilineTextAlignment(.leading).lineLimit(3)
                Spacer(minLength: 0)
                if let u = card.updated { Text(u, format: .relative(presentation: .named, unitsStyle: .abbreviated)).font(.caption2).foregroundStyle(.secondary) }
            }
            if !card.prompt.isEmpty, card.prompt.split(separator: "\n").first.map(String.init) != card.title {
                Text(verbatim: card.prompt).font(.caption).foregroundStyle(.secondary).lineLimit(2)
            }
            if card.state == "waiting" { Text("Waiting for you · tap to answer").font(.caption.weight(.semibold)).foregroundStyle(.orange) }
            if card.state == "draft" { Text("Write the first message").font(.caption).foregroundStyle(.secondary) }
            if card.state == "running", let progress { Text(verbatim: progress).font(.caption).foregroundStyle(.blue).lineLimit(2) }
            if card.project != nil || !card.tags.isEmpty {
                HStack(spacing: 6) {
                    if let p = card.project { Text(verbatim: p).font(.caption2).foregroundStyle(.secondary) }
                    ForEach(card.tags.prefix(3), id: \.self) { tag in
                        Text(verbatim: tag).font(.caption2).foregroundStyle(.secondary).padding(.horizontal, 6).padding(.vertical, 1).background(.quaternary, in: Capsule())
                    }
                }
                .lineLimit(1)
            }
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }
}

/// Damon's status panel (the Mac's Durum panel, Composer Plus `assistantTodos`): the to-do list in its owner groups (yours,
/// then Damon's) with the waiting state and its reason, Görevler (the live tasks, then the ended ones under History), the
/// chats that Resume after an AIProxy outage continued, today's summary and the projects that changed in the last 24 hours
/// (a tap opens one: its chats, to-do items and git branch). It reads the web panel's route on open, every 5 s while a
/// task runs, and on pull to refresh. Read only: the Mac keeps the list (tell Damon in the chat to change it).
/// The Mac's texts (items, reasons, task titles and results, summary lines, chat titles, commits) are data: Text(verbatim:).
struct StatusSheet: View {
    @EnvironmentObject var c: Client
    @Environment(\.dismiss) private var dismiss
    let sessionId: String
    @State private var view: StatusView?
    @State private var failed: String?
    @State private var historyOpen = false
    @State private var summaryOpen = false
    @State private var openProjects = Set<String>()
    @State private var git: [String: Result<(branch: String?, commits: [(hash: String, at: Date?, subject: String)]), Error>] = [:]
    /// The newest read wins (a poll and a pull to refresh can overlap), as in the web panel.
    @State private var seq = 0
    var body: some View {
        NavigationStack {
            List {
                if let v = view {
                    if !v.on { Text("Switch on Assistant status panel in Settings → Composer Plus on your Mac.").foregroundStyle(.secondary) }
                    else { content(v) }
                } else if failed == nil { HStack(spacing: 8) { ProgressView(); Text(String(localized: "status.loading", defaultValue: "Loading…", bundle: uiStrings)) } }
                if let f = failed { Text(String(localized: "status.readFailed", defaultValue: "Could not refresh: \(f)", bundle: uiStrings)).font(.footnote).foregroundStyle(.orange) }
            }
            .refreshable { await load(fresh: true) }
            .navigationTitle(String(localized: "status.title", defaultValue: "Status", bundle: uiStrings)).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
                if let at = view?.at { ToolbarItem(placement: .principal) { VStack(spacing: 0) { Text(String(localized: "status.title", defaultValue: "Status", bundle: uiStrings)).font(.headline); Text(String(localized: "status.updated", defaultValue: "List \(at.formatted(date: .omitted, time: .shortened))", bundle: uiStrings)).font(.caption2).foregroundStyle(.secondary) } } }
            }
            .task { await load() }
            .sheet(isPresented: $summaryOpen) { if let s = view?.summary { SummaryCards(at: s.at, projects: s.projects) } }
            // The summary went (a read on the next day): the cards close (the Mac's window closes too), no empty sheet.
            .onChange(of: view?.summary == nil) { _, gone in if gone { summaryOpen = false } }
            // While a task runs, read again every 5 s (the web panel's STATUS_POLL_MS); while the Mac translates the result
            // lines, every 3 s (the web panel's STATUS_GAP_MS) until it says that it is done. A failed read ends it.
            .task(id: view.map { $0.live.contains { $0.state == "running" } || $0.translating } ?? false) {
                while !Task.isCancelled, let v = view, v.translating || v.live.contains(where: { $0.state == "running" }) {
                    try? await Task.sleep(for: .seconds(v.live.contains { $0.state == "running" } ? 5 : 3))
                    if Task.isCancelled { return }
                    await load()
                    if failed != nil { return }
                }
            }
        }
    }
    @ViewBuilder private func content(_ v: StatusView) -> some View {
        if let s = v.summary {
            // The Mac's summary row (Furkan, 2026-11-27: "özet de kartlar gibi olsun … her proje için ayrı bir kart"): the
            // project names; a tap opens the summary as one card per project. Only a tap opens it.
            Section {
                Button { summaryOpen = true } label: {
                    HStack {
                        Text(verbatim: s.projects.map(\.project).joined(separator: " · ")).font(.subheadline).foregroundStyle(.primary).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "rectangle.grid.1x2").foregroundStyle(.secondary).accessibilityHidden(true)
                    }
                    .contentShape(Rectangle())
                }
                .accessibilityHint(Text(String(localized: "status.openSummary", defaultValue: "Open the summary as cards", bundle: uiStrings)))
            } header: { Text(verbatim: summaryTitle(s.at)) }
        }
        Section {
            if v.groups.isEmpty { Text("No items. Tell \(assistantName) a task that you have in mind.").foregroundStyle(.secondary) }
            ForEach(v.groups, id: \.owner) { g in
                HStack {
                    Text(g.owner == "agent" ? String(localized: "todos.groupAgent", defaultValue: "\(assistantName) will do", bundle: uiStrings) : String(localized: "todos.groupUser", defaultValue: "You will do", bundle: uiStrings)).font(.footnote.weight(.semibold)).foregroundStyle(g.owner == "agent" ? Color.accentColor : .secondary)
                    Text(verbatim: "\(g.items.count)").font(.footnote).foregroundStyle(.tertiary)
                    if g.waiting > 0 { Text(String(localized: "todos.waitingCount", defaultValue: "\(g.waiting) waiting", bundle: uiStrings)).font(.footnote).foregroundStyle(.orange) }
                }
                ForEach(g.items) { i in
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(verbatim: i.text).fontWeight(i.waiting == nil ? .regular : .medium)
                            if let w = i.waiting {
                                (Text(String(localized: "todos.waiting", defaultValue: "Waiting for you", bundle: uiStrings)).foregroundStyle(.orange) + Text(verbatim: " · ") + Text(w.since, format: .relative(presentation: .numeric, unitsStyle: .abbreviated))
                                    + (v.overdue.contains(i.id) ? Text(verbatim: " · ") + Text(String(localized: "todos.overdue", defaultValue: "Overdue", bundle: uiStrings)).foregroundStyle(.red).bold() : Text(verbatim: ""))).font(.caption)
                                Text(verbatim: w.reason).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        writeButton(.item(i, overdue: v.overdue.contains(i.id)), name: i.text, handover: i.owner != "agent")
                    }
                }
            }
        } header: { Text(String(localized: "todos.title", defaultValue: "To-do", bundle: uiStrings)) } footer: { Text("Tell \(assistantName) in the chat to add, give or remove an item. The list is kept on your Mac.") }
        if !v.suggestions.isEmpty {
            // The Mac's Get suggestions cards (their own window there): the newest set, shown as data; a tap writes
            // the card's text into Damon's message field (asking for new ones stays on the Mac).
            Section {
                ForEach(Array(v.suggestions.enumerated()), id: \.offset) { _, s in
                    Button { sendSuggestion(s) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            HStack(spacing: 6) {
                                if let p = s.project { Text(verbatim: p).font(.caption.weight(.semibold)).foregroundStyle(.secondary) }
                                Text(verbatim: s.title).fontWeight(.semibold)
                                if s.unverified { Text(String(localized: "status.suggestUnverified", defaultValue: "not verified", bundle: uiStrings)).font(.caption2).foregroundStyle(.orange) }
                            }
                            Text(verbatim: s.text)
                            Text(String(localized: "status.suggestWhy", defaultValue: "Why: \(s.why)", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary)
                            Text(String(localized: "status.suggestSource", defaultValue: "Source: \(s.source)", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            } header: { Text(String(localized: "status.suggestions", defaultValue: "Suggestions", bundle: uiStrings)) }
        }
        Section {
            if v.live.isEmpty && v.ended.isEmpty { Text("\(assistantName) has no tasks today.").foregroundStyle(.secondary) }
            ForEach(v.live) { t in taskRow(t, v) }
            if let o = v.outage, o.others > 0 { Text(String(localized: "status.outageMore", defaultValue: "AIProxy outage (\(o.at.formatted(date: .omitted, time: .shortened))): \(o.others) chat(s) continued", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary) }
            if !v.ended.isEmpty {
                DisclosureGroup(isExpanded: $historyOpen) { ForEach(v.ended) { t in taskRow(t, v) } } label: {
                    HStack { Text(String(localized: "status.history", defaultValue: "History", bundle: uiStrings)); Text(verbatim: "\(v.ended.count)").foregroundStyle(.tertiary) }
                }
            }
        } header: { HStack { Text(String(localized: "status.tasks", defaultValue: "Tasks", bundle: uiStrings)); Text(verbatim: "\(v.live.count)").foregroundStyle(.tertiary) } }
        Section {
            if v.projects.isEmpty { Text(String(localized: "status.projectsEmpty", defaultValue: "No project changed in the last 24 hours.", bundle: uiStrings)).foregroundStyle(.secondary) }
            ForEach(v.projects) { p in
                DisclosureGroup(isExpanded: Binding(get: { openProjects.contains(p.id) }, set: { if $0 { openProjects.insert(p.id) } else { openProjects.remove(p.id) } })) {
                    projectDetail(p, v)
                } label: {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(verbatim: p.title).font(.subheadline.weight(.semibold))
                            if let line = v.lines[p.id] { Text(verbatim: line).font(.caption).foregroundStyle(.secondary) }
                            else { Text(String(localized: "status.projectChats", defaultValue: "\(p.count) chats changed", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary) }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        writeButton(.project(p, line: v.lines[p.id]), name: p.title)
                    }
                }
            }
        } header: { Text(String(localized: "status.projects", defaultValue: "Projects", bundle: uiStrings)) }
    }
    /// → (the Mac's Write in the message box; for an item of yours, Give to the assistant): the row's text after the chat's
    /// draft, then the sheet closes and the message field has the focus. Nothing is sent. Borderless: in a List row, only
    /// the arrow takes its tap, not the whole row.
    /// A suggestion card tap: its text goes into Damon's message field (as the Mac's card sends it; here nothing is
     /// sent until the user sends), then the sheet closes.
    private func sendSuggestion(_ s: StatusSuggestion) {
        let one = { (t: String) in t.split(whereSeparator: \.isWhitespace).joined(separator: " ") }
        c.writeDraft(String(localized: "status.suggestMessage", defaultValue: "Suggestion: \(one(s.title)) — \(one(s.text))", bundle: uiStrings), sessionId)
        dismiss()
    }
    private func writeButton(_ row: StatusRow, name: String, handover: Bool = false) -> some View {
        let label = handover ? String(localized: "todos.handover", defaultValue: "Give to the assistant: \(name)", bundle: uiStrings) : String(localized: "status.insert", defaultValue: "Write in the message box: \(name)", bundle: uiStrings)
        let short = handover ? String(localized: "todos.handoverShort", defaultValue: "Give to the assistant", bundle: uiStrings) : String(localized: "status.insertShort", defaultValue: "Write in the message box", bundle: uiStrings)
        let locale = c.uiLocale
        return Button {
            c.writeDraft(statusInsert(row, now: Date(), span: { Duration.seconds(max(0, $0)).formatted(.units(allowed: [.hours, .minutes, .seconds], width: .abbreviated, maximumUnitCount: 1).locale(locale)) }), sessionId)
            dismiss()
        } label: { Image(systemName: "arrow.right").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle()) }
            .buttonStyle(.borderless).accessibilityLabel(Text(verbatim: label)).help(Text(verbatim: short))
    }
    private func taskRow(_ t: StatusTask, _ v: StatusView) -> some View {
        HStack(alignment: .top) {
        Button { open(t.id) } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: t.title).foregroundStyle(.primary)
                (Text(statusTaskState(t.state)).foregroundStyle(t.state == "running" ? Color.accentColor : t.state == "done" ? .green : t.state == "stopped" ? .secondary : .orange)
                    + Text(verbatim: " · ") + Text(Duration.seconds(max(0, (t.ended ?? Date()).timeIntervalSince(t.started))), format: .units(allowed: [.hours, .minutes, .seconds], width: .abbreviated, maximumUnitCount: 1))).font(.caption)
                if let o = v.outage, o.resumed.contains(t.id) { Text(String(localized: "status.outageRow", defaultValue: "Continued after the outage · \(o.at.formatted(date: .omitted, time: .shortened))", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary) }
                if let r = t.result { Text(verbatim: r).font(.caption).foregroundStyle(.secondary) }
            }
            .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle()) // the whole row opens the task
        }
        .buttonStyle(.plain)
        writeButton(.task(t, outage: v.outage.flatMap { $0.resumed.contains(t.id) ? $0.at.formatted(date: .omitted, time: .shortened) : nil }), name: t.title)
        }
    }
    @ViewBuilder private func projectDetail(_ p: StatusProject, _ v: StatusView) -> some View {
        ForEach(p.chats) { ch in
            Button { open(ch.id) } label: {
                HStack { Text(verbatim: ch.title).font(.subheadline).foregroundStyle(.primary); Spacer()
                    if ch.running { Text(String(localized: "status.task.running", defaultValue: "Working", bundle: uiStrings)).font(.caption).foregroundStyle(Color.accentColor) }
                    else if let u = ch.updated { Text(u, format: .relative(presentation: .named, unitsStyle: .abbreviated)).font(.caption).foregroundStyle(.secondary) } }
            }
        }
        let todos = v.groups.flatMap(\.items).filter { statusFold($0.text).contains(statusFold(p.title)) }
        ForEach(todos) { i in VStack(alignment: .leading) { Text(verbatim: i.text).font(.subheadline); Text(i.owner == "agent" ? String(localized: "todos.groupAgent", defaultValue: "\(assistantName) will do", bundle: uiStrings) : String(localized: "todos.groupUser", defaultValue: "You will do", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary) } }
        switch git[p.id] {
        case nil: HStack(spacing: 8) { ProgressView(); Text(String(localized: "status.loading", defaultValue: "Loading…", bundle: uiStrings)).font(.caption) }.task { await loadGit(p.id) }
        case .failure(let e)?: Text(String(localized: "status.readFailed", defaultValue: "Could not refresh: \(userText(e))", bundle: uiStrings)).font(.caption).foregroundStyle(.orange)
        case .success(let g)?:
            if let b = g.branch {
                Text(String(localized: "status.branch", defaultValue: "Branch: \(b)", bundle: uiStrings)).font(.caption)
                ForEach(g.commits, id: \.hash) { cm in
                    VStack(alignment: .leading, spacing: 1) {
                        HStack(alignment: .firstTextBaseline) { Text(verbatim: cm.hash).font(.caption2.monospaced()).foregroundStyle(.secondary); Text(verbatim: cm.subject).font(.caption) }
                        if let at = cm.at { Text(at, format: .relative(presentation: .named, unitsStyle: .abbreviated)).font(.caption2).foregroundStyle(.secondary) }
                    }
                }
            } else { Text(String(localized: "status.noGit", defaultValue: "Not a git repository.", bundle: uiStrings)).font(.caption).foregroundStyle(.secondary) }
        }
    }
    private func open(_ id: String) { dismiss(); c.open(id) }
    private func load(fresh: Bool = false) async {
        seq += 1; let mine = seq
        if fresh { git = [:] } // the open projects read their git details again (the web clears them first too)
        do {
            let v = try await c.loadStatus(sessionId, fresh: fresh)
            guard mine == seq else { return } // a newer read started meanwhile
            if let v { view = v }; failed = nil
        } catch is CancellationError {} catch { if mine == seq { failed = userText(error) } }
    }
    private func loadGit(_ project: String) async {
        do { let g = try await c.loadStatusProject(sessionId, project); git[project] = .success(g) }
        catch is CancellationError {} catch { git[project] = .failure(error) }
    }
}
/// "Özet · 09:30": the summary's title with the time when Damon wrote it (the Mac's `status.summary` and clock).
func summaryTitle(_ at: Date) -> String { String(localized: "status.summary", defaultValue: "Summary", bundle: uiStrings) + " · " + at.formatted(date: .omitted, time: .shortened) }
/// The summary as cards (the Mac's summary window, client.js SummaryDialog): one card per project, the project name as its
/// title and its text as its body, in Damon's order. × (or a swipe down) closes it. The texts can be selected.
struct SummaryCards: View {
    @Environment(\.dismiss) private var dismiss
    let at: Date
    let projects: [(project: String, text: String)]
    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 12) {
                    ForEach(Array(projects.enumerated()), id: \.offset) { _, p in
                        VStack(alignment: .leading, spacing: 6) {
                            Text(verbatim: p.project).font(.headline)
                            Text(verbatim: p.text).font(.subheadline)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading).padding(14)
                        .background(RoundedRectangle(cornerRadius: 12).strokeBorder(Color.secondary.opacity(0.35), lineWidth: 0.5))
                        .textSelection(.enabled).accessibilityElement(children: .combine)
                    }
                }
                .padding(16)
            }
            .navigationTitle(summaryTitle(at)).navigationBarTitleDisplayMode(.inline)
            // The × of the Mac window, as an icon (Furkan: icon buttons only); a swipe down closes it too.
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button { dismiss() } label: { Image(systemName: "xmark") }.accessibilityLabel("Close") } }
        }
    }
}
// END StatusSheet

// MARK: - Damon card stack (Composer Plus `statusCards`)

/// What a tap in the deck asks for (the pure `DeckView` only draws).
/// ponytail: the deck is not on screen since 2026-11-24 (Furkan: the cards covered the chat); its stateful CardDeck view
/// is deleted (git history has it). DeckView stays only for testCardDeckScreenshots; statusCards and statusQueue keep the
/// tables shared with client.js. Delete DeckView too when no phone card view comes back.
enum DeckAction { case ask(StatusCard), done(StatusCard), reply(StatusCard), watch(StatusCard), seen(StatusCard), write(StatusCard), approve(String), projects, pick(Int), later(String) }

/// The deck as the Mac's Durum panel shows it, drawn from data (no Client): the count bar, the Onay card (at most one),
/// then the Sorun, Senden, Sürüyor and Bugün bitti cards. Closed: the top card with the edges of the cards behind it and
/// a "+N". Open: all cards one under the other in a scroll view (`maxHeight`); Bugün bitti and your notes are folded rows.
/// `compact`: you type, so the Onay card is one line and has no Approve button. The Mac's texts (titles, reasons, results,
/// sentences) are data: Text(verbatim:). `b`: the table of the UI language.
struct DeckView: View {
    let cards: StatusCards, sentences: [String]
    var loaded = true
    /// The Mac's status panel is off: only the count bar, with the hint to switch it on.
    var off = false
    let now: Date, b: Bundle, locale: Locale
    var compact = false, busy = false
    let maxHeight: CGFloat
    /// False draws the open list without a scroll view (the screenshot test: ImageRenderer cannot draw a scroll view).
    var scrolls = true
    /// Phase 2 views of the open deck: "stack" (the list), "queue" (the decision queue), "brief" (the briefing). `queue`:
    /// `statusQueue`; `options`: the choice's options (the "karar" entry); `answered`/`answeredTotal`: the count of the
    /// head line; `index`: the entry on screen.
    var mode: Binding<String> = .constant("stack")
    var queue: [QueueEntry] = []
    var options: [ChatOption] = []
    var answered = 0, answeredTotal = 0
    var index: Binding<Int> = .constant(0)
    @Binding var open: Bool
    @Binding var doneOpen: Bool
    @Binding var notesOpen: Bool
    let act: (DeckAction) -> Void
    @State private var topicsOpen = false
    @State private var listHeight: CGFloat = 0

    private var total: Int { (cards.approval == nil ? 0 : 1) + cards.all.count }
    static func color(_ g: String) -> Color {
        switch g { case "onay": .accentColor; case "karar": .purple; case "sorun": .red; case "senden": .orange; case "suruyor": .gray; default: .green }
    }
    private static func glyph(_ g: String) -> String {
        switch g { case "onay": "●"; case "karar": "◇"; case "sorun": "▲"; case "senden": "◆"; case "suruyor": "○"; default: "✓" }
    }
    private func typeWord(_ g: String) -> String {
        switch g {
        case "onay": String(localized: "cards.onay", defaultValue: "Approval waits", bundle: b)
        case "sorun": String(localized: "cards.sorun", defaultValue: "Problem", bundle: b)
        case "senden": String(localized: "cards.senden", defaultValue: "For you", bundle: b)
        case "suruyor": String(localized: "cards.suruyor", defaultValue: "Running", bundle: b)
        default: String(localized: "cards.bitti", defaultValue: "Done today", bundle: b)
        }
    }
    private func span(_ t: TimeInterval) -> String {
        Duration.seconds(max(0, t)).formatted(.units(allowed: [.hours, .minutes, .seconds], width: .abbreviated, maximumUnitCount: 1).locale(locale))
    }
    private var countText: String {
        if !loaded { return String(localized: "status.loading", defaultValue: "Loading…", bundle: b) }
        if off { return String(localized: "Switch on Assistant status panel in Settings → Composer Plus on your Mac.", bundle: b) }
        let k = cards.counts
        let parts = [k.onay > 0 ? String(localized: "cards.count.onay", defaultValue: "\(k.onay) approval(s)", bundle: b) : nil,
                     k.sorun > 0 ? String(localized: "cards.count.sorun", defaultValue: "\(k.sorun) problem(s)", bundle: b) : nil,
                     k.senden > 0 ? String(localized: "cards.count.senden", defaultValue: "\(k.senden) for you", bundle: b) : nil,
                     k.suruyor > 0 ? String(localized: "cards.count.suruyor", defaultValue: "\(k.suruyor) running", bundle: b) : nil,
                     k.bitti > 0 ? String(localized: "cards.count.bitti", defaultValue: "\(k.bitti) done", bundle: b) : nil].compactMap { $0 }
        return parts.isEmpty ? String(localized: "cards.none", defaultValue: "Nothing open", bundle: b) : parts.joined(separator: " · ")
    }

    var body: some View {
        VStack(spacing: 6) {
            countBar
            if off {} else if open { viewPicker; openList } else if total > 0 { closedStack }
        }
        .padding(.horizontal, 12).padding(.vertical, 6)
        .animation(.snappy, value: open)
    }

    // MARK: count bar
    /// A tap or a drag down opens the deck, a drag up closes it; the buttons keep their own taps.
    private var countBar: some View {
        HStack(spacing: 8) {
            Text(verbatim: countText).font(.footnote.weight(.semibold)).lineLimit(off ? 3 : 1).minimumScaleFactor(0.75).frame(maxWidth: .infinity, alignment: .leading)
            Button { act(.projects) } label: { Text(String(localized: "status.projects", defaultValue: "Projects", bundle: b)).font(.footnote).lineLimit(1) }
                .buttonStyle(.bordered).controlSize(.small)
            Button { open.toggle() } label: { Image(systemName: open ? "chevron.up" : "chevron.down").frame(width: 36, height: 36).contentShape(Rectangle()) }
                .accessibilityLabel(Text(verbatim: open ? String(localized: "Hide", bundle: b) : String(localized: "Show", bundle: b)))
        }
        .contentShape(Rectangle())
        .onTapGesture { open = true }
        .gesture(DragGesture(minimumDistance: 16).onEnded { v in
            if v.translation.height > 16 { open = true } else if v.translation.height < -16 { open = false }
        })
    }

    // MARK: closed: the top card, the edges of the cards behind it and "+N"
    private var closedStack: some View {
        let behind = min(total - 1, 2)
        return ZStack(alignment: .top) {
            topCard
        }
        .frame(maxWidth: .infinity)
        .padding(.bottom, CGFloat(behind) * 6)
        .background(alignment: .top) {
            ZStack(alignment: .top) {
                if behind >= 2 { edge(inset: 20, down: 12) }
                if behind >= 1 { edge(inset: 10, down: 6) }
            }
            .onTapGesture { open = true }
        }
        .overlay(alignment: .bottomTrailing) {
            if total > 1 {
                Button { open = true } label: { Text(verbatim: "+\(total - 1)").font(.caption2.weight(.bold)).padding(.horizontal, 7).padding(.vertical, 2).background(Capsule().fill(Color(.secondarySystemFill))) }
                    .buttonStyle(.plain).padding(.trailing, 14).offset(y: 2)
                    .accessibilityLabel(Text(verbatim: "+\(total - 1)"))
            }
        }
    }
    private func edge(inset: CGFloat, down: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color(.tertiarySystemFill)).frame(height: 36).padding(.horizontal, inset).offset(y: down)
    }
    @ViewBuilder private var topCard: some View {
        if cards.approval != nil { onayCard } else if let first = cards.all.first { card(first) }
    }

    // MARK: open
    @ViewBuilder private var openList: some View {
        let list = VStack(alignment: .leading, spacing: 8) {
            if mode.wrappedValue == "queue" { queueView } else if mode.wrappedValue == "brief" { briefView } else { stackList }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if scrolls {
            ScrollView { list.onGeometryChange(for: CGFloat.self) { $0.size.height } action: { listHeight = $0 } }
                .frame(height: min(max(listHeight, 1), maxHeight))
        } else { list }
    }
    /// The Cards view: today's open list.
    @ViewBuilder private var stackList: some View {
        VStack(alignment: .leading, spacing: 8) {
            if cards.approval != nil { onayCard }
            ForEach(["sorun", "senden", "suruyor"], id: \.self) { g in ForEach(cards.groups[g] ?? []) { card($0) } }
            let done = cards.groups["bitti"] ?? []
            if !done.isEmpty {
                foldRow(open: $doneOpen, title: typeWord("bitti") + " \(done.count)" + (cards.counts.fresh > 0 ? " · " + String(localized: "cards.fresh", defaultValue: "\(cards.counts.fresh) new", bundle: b) : ""))
                if doneOpen { ForEach(done) { card($0) } }
            }
            if !cards.notes.isEmpty {
                foldRow(open: $notesOpen, title: String(localized: "cards.notes", defaultValue: "Your notes", bundle: b) + " \(cards.notes.count)")
                if notesOpen {
                    ForEach(cards.notes) { n in Text(verbatim: n.text).font(.subheadline).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 10) }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    private func foldRow(open: Binding<Bool>, title: String) -> some View {
        Button { withAnimation(.snappy) { open.wrappedValue.toggle() } } label: {
            HStack(spacing: 6) { Text(verbatim: open.wrappedValue ? "▾" : "▸").accessibilityHidden(true); Text(verbatim: title).font(.footnote.weight(.semibold)); Spacer(minLength: 0) }
                .foregroundStyle(.secondary).frame(minHeight: 32).contentShape(Rectangle())
        }
        .buttonStyle(.plain).accessibilityLabel(Text(verbatim: title)).accessibilityValue(Text(verbatim: open.wrappedValue ? String(localized: "Expanded", bundle: b) : String(localized: "Collapsed", bundle: b)))
    }

    // MARK: phase 2: view picker, decision queue, briefing
    private var viewPicker: some View {
        Picker(String(localized: "cards.views", defaultValue: "View", bundle: b), selection: mode) {
            Text(String(localized: "cards.view.stack", defaultValue: "Cards", bundle: b)).tag("stack")
            Text(String(localized: "cards.view.queue", defaultValue: "Queue", bundle: b)).tag("queue")
            Text(String(localized: "cards.view.brief", defaultValue: "Briefing", bundle: b)).tag("brief")
        }
        .pickerStyle(.segmented)
    }
    private var at: Int { max(0, min(index.wrappedValue, queue.count - 1)) }
    /// One entry of the queue: the Onay card (the only place that draws it in these views), a Senden card, or the choice.
    @ViewBuilder private func entryView(_ e: QueueEntry) -> some View {
        switch e.kind {
        case "onay": onayCard
        case "karar": choiceCard
        default: if let c = e.card { card(c) }
        }
    }
    private var choiceCard: some View {
        frame("karar") {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Text(verbatim: Self.glyph("karar")).foregroundStyle(Self.color("karar")).accessibilityHidden(true)
                    Text(String(localized: "queue.choiceTitle", defaultValue: "\(assistantName) asks you to choose", bundle: b)).font(.subheadline.weight(.semibold))
                    Spacer(minLength: 0)
                }
                // The user types: no option buttons (as OptionButtons hide while the text field has text).
                if !compact { ForEach(options, id: \.n) { o in
                    Button { act(.pick(o.n)) } label: {
                        Text(verbatim: "\(o.n). \(o.label)").font(.subheadline).multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .buttonStyle(.bordered).tint(o.recommended ? .accentColor : .secondary).disabled(busy)
                    .accessibilityLabel(Text(verbatim: "\(o.n). \(o.label)"))
                } }
            }
        }
        .accessibilityElement(children: .contain)
    }
    private var queueView: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(String(localized: "queue.left", defaultValue: "\(queue.count) left", bundle: b))
                Spacer(minLength: 8)
                Text(String(localized: "queue.answered", defaultValue: "\(answered)/\(answeredTotal) answered", bundle: b))
            }
            .font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
            if queue.isEmpty {
                VStack(spacing: 4) {
                    Text(String(localized: "queue.empty", defaultValue: "Nothing waits for you", bundle: b)).font(.subheadline.weight(.semibold))
                    if cards.counts.suruyor > 0 {
                        Text(String(localized: "queue.emptyRunning", defaultValue: "\(cards.counts.suruyor) running. \(assistantName) tells you.", bundle: b)).font(.caption).foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity).padding(.vertical, 12)
            } else {
                let e = queue[at]
                HStack(spacing: 6) {
                    Text(verbatim: "\(at + 1) / \(queue.count)").font(.caption).foregroundStyle(.secondary)
                    if e.live && e.kind != "onay" { tag(String(localized: "cards.live", defaultValue: "LIVE", bundle: b), .red) }
                }
                entryView(e)
                HStack {
                    Button(String(localized: "queue.prev", defaultValue: "Previous", bundle: b)) { index.wrappedValue = at - 1 }.disabled(at == 0)
                    Spacer(minLength: 0)
                    Button(String(localized: "queue.later", defaultValue: "Later", bundle: b)) { act(.later(e.key)) }
                    Spacer(minLength: 0)
                    Button(String(localized: "queue.next", defaultValue: "Next", bundle: b)) { index.wrappedValue = at + 1 }.disabled(at >= queue.count - 1)
                }
                .buttonStyle(.bordered).controlSize(.small)
            }
        }
    }
    private var briefView: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(verbatim: now.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(locale))).font(.caption).foregroundStyle(.secondary)
            if let e = queue.first {
                Text(String(localized: "brief.next", defaultValue: "Next task · 1 of \(queue.count)", bundle: b)).font(.subheadline.weight(.semibold))
                entryView(e)
            } else {
                Text(String(localized: "brief.nothing", defaultValue: "Nothing needed from you", bundle: b)).font(.subheadline.weight(.semibold))
            }
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible(), spacing: 8)], spacing: 8) {
                tile("senden", queue.count, String(localized: "brief.waiting", defaultValue: "Waits for you", bundle: b)) { index.wrappedValue = 0; mode.wrappedValue = "queue" }
                tile("sorun", cards.counts.sorun, typeWord("sorun")) { mode.wrappedValue = "stack" }
                tile("suruyor", cards.counts.suruyor, typeWord("suruyor")) { mode.wrappedValue = "stack" }
                tile("bitti", cards.counts.bitti, typeWord("bitti")) { doneOpen = true; mode.wrappedValue = "stack" }
            }
            let done = cards.groups["bitti"] ?? []
            if !done.isEmpty {
                Text(String(localized: "brief.doneList", defaultValue: "Done today", bundle: b)).font(.subheadline.weight(.semibold)).padding(.top, 4)
                ForEach(done) { c in
                    HStack(spacing: 8) {
                        Text(verbatim: Self.glyph("bitti")).foregroundStyle(Self.color("bitti")).accessibilityHidden(true)
                        Button { act(.watch(c)) } label: { Text(verbatim: c.title).font(.subheadline).lineLimit(2).multilineTextAlignment(.leading) }
                            .buttonStyle(.plain).disabled(c.task == nil)
                        Spacer(minLength: 0)
                        Text(verbatim: c.since.formatted(.dateTime.hour().minute().locale(locale))).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
        }
    }
    private func tile(_ g: String, _ count: Int, _ label: String, _ go: @escaping () -> Void) -> some View {
        Button(action: go) {
            HStack {
                Text(verbatim: label).font(.footnote).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 4)
                Text(verbatim: "\(count)").font(.headline).monospacedDigit()
            }
            .foregroundStyle(Self.color(g)).padding(10).frame(maxWidth: .infinity, minHeight: 44)
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Self.color(g).opacity(0.10)))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Self.color(g).opacity(0.45), lineWidth: 1))
        }
        .buttonStyle(.plain).accessibilityLabel(Text(verbatim: "\(label): \(count)"))
    }

    // MARK: cards
    private func tag(_ s: String, _ color: Color) -> some View {
        Text(verbatim: s).font(.caption2.weight(.bold)).foregroundStyle(.white).padding(.horizontal, 5).padding(.vertical, 1).background(Capsule().fill(color))
    }
    private func frame<V: View>(_ g: String, @ViewBuilder _ content: () -> V) -> some View {
        let color = Self.color(g)
        return content().padding(10).frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(color.opacity(0.10)))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(color.opacity(0.45), lineWidth: 1))
    }
    private func card(_ c: StatusCard) -> some View {
        let color = Self.color(c.group)
        return frame(c.group) {
            HStack(alignment: .top, spacing: 8) {
                Text(verbatim: Self.glyph(c.group)).font(.subheadline).foregroundStyle(color).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(verbatim: c.title).font(.subheadline.weight(.semibold)).lineLimit(3).multilineTextAlignment(.leading)
                        if c.fresh { tag(String(localized: "cards.new", defaultValue: "new", bundle: b), .green) }
                    }
                    stateLine(c)
                    if let r = reason(c) { Text(verbatim: r).font(.caption).foregroundStyle(.secondary).lineLimit(3) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                mainButton(c)
            }
        }
        .accessibilityElement(children: .contain)
    }
    /// "state · time": the time is the age (Sorun, Senden, Sürüyor) or the end's clock time (Bitti).
    private func stateLine(_ c: StatusCard) -> some View {
        let time = c.group == "bitti" ? c.since.formatted(.dateTime.hour().minute().locale(locale)) : span(now.timeIntervalSince(c.since))
        let state: String? = switch c.group {
        case "sorun": c.task.map { statusTaskState($0.state, bundle: b) }
        case "senden": String(localized: "todos.waiting", defaultValue: "Waiting for you", bundle: b)
        case "suruyor": c.task.map { statusTaskState($0.state, bundle: b) } ?? String(localized: "cards.withAgent", defaultValue: "With \(assistantName)", bundle: b)
        default: c.task.map { statusTaskState($0.state, bundle: b) }
        }
        let first = (state.map { Text(verbatim: $0).foregroundStyle(Self.color(c.group)) } ?? Text(verbatim: "")) + Text(verbatim: state == nil ? time : " · " + time).foregroundStyle(.secondary)
        let over = c.overdue ? Text(verbatim: " · ").foregroundStyle(.secondary) + Text(String(localized: "todos.overdue", defaultValue: "Overdue", bundle: b)).foregroundStyle(.red).bold() : Text(verbatim: "")
        return (first + over).font(.caption)
    }
    private func reason(_ c: StatusCard) -> String? {
        if c.group == "senden", let w = c.item?.waiting { return w.reason }
        if let r = c.task?.result, !r.isEmpty { return r }
        return nil
    }
    @ViewBuilder private func mainButton(_ c: StatusCard) -> some View {
        let waits = c.item?.waiting != nil || c.task?.state == "waiting"
        switch c.group {
        case "sorun": actionButton(c, String(localized: "cards.ask", defaultValue: "Ask \(assistantName)", bundle: b), .ask(c))
        case "senden": waits ? actionButton(c, String(localized: "cards.reply", defaultValue: "Reply", bundle: b), .reply(c)) : actionButton(c, String(localized: "cards.done", defaultValue: "Done", bundle: b), .done(c))
        case "suruyor":
            if c.task != nil { actionButton(c, String(localized: "cards.watch", defaultValue: "Watch", bundle: b), .watch(c)) }
            else {
                Button { act(.write(c)) } label: { Image(systemName: "arrow.right").frame(minWidth: 36, minHeight: 36).contentShape(Rectangle()) }
                    .buttonStyle(.borderless).accessibilityLabel(Text(verbatim: typeWord(c.group) + ", " + String(localized: "status.insert", defaultValue: "Write in the message box: \(c.title)", bundle: b)))
            }
        default: actionButton(c, String(localized: "cards.seen", defaultValue: "Seen", bundle: b), .seen(c))
        }
    }
    private func actionButton(_ c: StatusCard, _ label: String, _ a: DeckAction) -> some View {
        Button { act(a) } label: { Text(verbatim: label).font(.subheadline.weight(.semibold)).lineLimit(1).fixedSize() }
            .buttonStyle(.bordered).controlSize(.small).tint(Self.color(c.group))
            .accessibilityLabel(Text(verbatim: "\(typeWord(c.group)), \(label): \(c.title)"))
    }

    // MARK: Onay card
    private var onayCount: Int { sentences.isEmpty ? (cards.approval?.items.count ?? 0) : sentences.count }
    private var onayCard: some View {
        let a = cards.approval!
        let live = sentences.contains(where: liveApproval) || a.items.contains { liveApproval($0.text) }
        let approve = String(localized: "Approve", bundle: b)
        return frame("onay") {
            if compact {
                HStack(spacing: 8) {
                    Text(verbatim: Self.glyph("onay")).foregroundStyle(Self.color("onay")).accessibilityHidden(true)
                    Text(String(localized: "cards.waitingCount", defaultValue: "\(onayCount) approval(s) waiting", bundle: b)).font(.subheadline.weight(.semibold))
                    if live { tag(String(localized: "cards.live", defaultValue: "LIVE", bundle: b), .red) }
                    Spacer(minLength: 0)
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 6) {
                        Text(verbatim: Self.glyph("onay")).foregroundStyle(Self.color("onay")).accessibilityHidden(true)
                        Text(verbatim: typeWord("onay") + (a.since.map { " · " + span(now.timeIntervalSince($0)) } ?? "")).font(.subheadline.weight(.semibold))
                        if live { tag(String(localized: "cards.live", defaultValue: "LIVE", bundle: b), .red) }
                        Spacer(minLength: 0)
                    }
                    ForEach(sentences, id: \.self) { s in
                        VStack(alignment: .leading, spacing: 6) {
                            if liveApproval(s) { tag(String(localized: "cards.live", defaultValue: "LIVE", bundle: b), .red) }
                            Text(verbatim: s.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)).font(.subheadline)
                                .frame(maxWidth: .infinity, alignment: .leading).fixedSize(horizontal: false, vertical: true).accessibilityHidden(true)
                            HStack { Spacer(minLength: 0)
                                Button { act(.approve(s)) } label: { Text(verbatim: approve).font(.subheadline.weight(.semibold)).lineLimit(1).fixedSize() }
                                    .buttonStyle(.borderedProminent).controlSize(.small).disabled(busy)
                                    .accessibilityLabel(Text(verbatim: "\(typeWord("onay")), \(approve): \(s)"))
                            }
                        }
                    }
                    if !a.items.isEmpty {
                        DisclosureGroup(isExpanded: $topicsOpen) {
                            VStack(alignment: .leading, spacing: 4) {
                                ForEach(a.items) { i in Text(verbatim: cardMark(i.text).title).font(.caption).frame(maxWidth: .infinity, alignment: .leading) }
                            }
                        } label: { Text(String(localized: "cards.topics", defaultValue: "\(a.items.count) topic(s)", bundle: b)).font(.caption).foregroundStyle(.secondary) }
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
    }
}
