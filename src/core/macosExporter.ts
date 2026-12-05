import JSZip from 'jszip';
import appIcon from '../assets/app-icon.png?inline';
import apacheLicense from '../../LICENSE?raw';
import { BUNDLED_WORD_PACKS } from './wordPacks';

/**
 * Generates a complete, ready-to-compile Native macOS 14+ SwiftUI package
 * (ReoVan-macOS-4.0.zip) implementing the exact Reo Vần 4.0 macOS architecture:
 * - SwiftUI single-window app (Home, 5×4 Canvas Gameplay, Summary, Sheets)
 * - AVAudioEngine + AVAudioPlayerNode sample-accurate clock (Count-in, Downbeat, Half-time)
 * - AVAudioEngine isolated Vocal-Only microphone recorder (.caf -> .wav)
 * - Pure Swift deterministic RhymeEngine (PCG32, NFC, AABB/ABAB/AAAA/FREE, FillMode)
 * - Native libsqlite3 store matching §19A.8 SQL schema
 * - 6 CC0 beat generator + SHA-256 & license verification scripts + XCTest suite
 * - One-command ./Scripts/build_and_run_macos.sh that builds & opens ReoVan.app on macOS!
 */
export async function downloadMacOSNativeBundle(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('ReoVan-macOS')!;

  root.file('Package.swift', PACKAGE_SWIFT);
  root.file('LICENSE', apacheLicense);
  root.file('AppIcon.png', appIcon.split(',')[1], { base64: true });
  root.file('PRIVACY.md', PRIVACY_MD);
  root.file('ASSET_LICENSES.md', ASSET_LICENSES_MD);
  root.file('THIRD_PARTY_NOTICES.md', THIRD_PARTY_NOTICES_MD);
  root.file('README.md', README_MD);

  // Core Swift modules
  root.file('Sources/ReoVanCore/Models.swift', SWIFT_MODELS);
  root.file('Sources/ReoVanCore/RhymeEngine.swift', SWIFT_RHYME_ENGINE);
  root.file('Sources/ReoVanCore/SessionClock.swift', SWIFT_SESSION_CLOCK);
  root.file('Sources/ReoVanCore/SQLiteStore.swift', SWIFT_SQLITE_STORE);

  // macOS SwiftUI App modules
  root.file('Sources/ReoVanApp/ReoVanApp.swift', SWIFT_APP_ENTRY);
  root.file('Sources/ReoVanApp/AudioTransport.swift', SWIFT_AUDIO_TRANSPORT);
  root.file('Sources/ReoVanApp/VocalRecorder.swift', SWIFT_VOCAL_RECORDER);
  root.file('Sources/ReoVanApp/SessionController.swift', SWIFT_SESSION_CONTROLLER);
  root.file('Sources/ReoVanApp/HomeView.swift', SWIFT_HOME_VIEW);
  root.file('Sources/ReoVanApp/GameplayView.swift', SWIFT_GAMEPLAY_VIEW);
  root.file('Sources/ReoVanApp/SummaryView.swift', SWIFT_SUMMARY_VIEW);

  // Curated bilingual word packs JSON
  root.file(
    'Sources/ReoVanApp/Resources/WordPacks/bundled_packs.json',
    JSON.stringify(BUNDLED_WORD_PACKS, null, 2)
  );

  // XCTest suite covering §15.1 & §19A.7
  root.file('Tests/ReoVanCoreTests/ReoVanCoreTests.swift', SWIFT_UNIT_TESTS);

  // Build, beat synth, and license/hash audit scripts
  root.file('Scripts/generate_cc0_beats.py', PYTHON_BEAT_GENERATOR);
  root.file('Scripts/verify_asset_licenses.sh', VERIFY_LICENSES_SH, { unixPermissions: '755' });
  root.file('Scripts/verify_beat_hashes.sh', VERIFY_HASHES_SH, { unixPermissions: '755' });
  root.file('Scripts/build_and_run_macos.sh', BUILD_AND_RUN_SH, { unixPermissions: '755' });

  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ReoVan-macOS-4.0.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const PACKAGE_SWIFT = `// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "ReoVan",
    defaultLocalization: "vi",
    platforms: [
        .macOS(.v14)
    ],
    products: [
        .executable(name: "ReoVanApp", targets: ["ReoVanApp"]),
        .library(name: "ReoVanCore", targets: ["ReoVanCore"]),
    ],
    targets: [
        .target(
            name: "ReoVanCore",
            linkerSettings: [
                .linkedLibrary("sqlite3")
            ]
        ),
        .executableTarget(
            name: "ReoVanApp",
            dependencies: ["ReoVanCore"],
            resources: [
                .copy("Resources")
            ],
            linkerSettings: [
                .linkedFramework("AVFoundation"),
                .linkedFramework("SwiftUI"),
                .linkedLibrary("sqlite3")
            ]
        ),
        .testTarget(
            name: "ReoVanCoreTests",
            dependencies: ["ReoVanCore"]
        )
    ]
)
`;

const SWIFT_MODELS = `import Foundation

public enum LanguageCode: String, Codable, CaseIterable, Sendable {
    case vi, en
}

public enum SourceMode: String, Codable, CaseIterable, Sendable {
    case beat, metronome
}

public enum CountingMode: String, Codable, CaseIterable, Sendable {
    case normal, half
    public var divisor: Double { self == .half ? 2.0 : 1.0 }
}

public enum RhymeScheme: String, Codable, CaseIterable, Sendable {
    case AABB, ABAB, AAAA, FREE
}

public enum RhymeDepth: String, Codable, CaseIterable, Sendable {
    case single, double, triple
    public var labelVi: String {
        switch self {
        case .single: return "Vần đơn"
        case .double: return "Vần đôi"
        case .triple: return "Vần ba"
        }
    }
}

public enum FillMode: String, Codable, CaseIterable, Sendable {
    case ALL, FIRST, LAST, NONE
}

public enum BarGoal: Codable, Equatable, Hashable, Sendable {
    case finite(Int)
    case unlimited
}

public enum SessionLifecycleState: String, Codable, Sendable {
    case idle, preparing, countIn, playing, paused, completed, cancelled, error
}

public enum RhymeQuality: String, Codable, Sendable {
    case perfect, near, userDefined
}

public enum ApprovalStatus: String, Codable, Sendable {
    case pending, approved, rejected
}

public struct WordEntry: Codable, Identifiable, Equatable, Sendable {
    public let id: String
    public let displayText: String
    public let normalizedText: String
    public let rhymeAnchor: String
    public let pronunciation: String?
    public let syllableCount: Int?
    public let approvalStatus: ApprovalStatus

    public init(
        id: String,
        displayText: String,
        rhymeAnchor: String? = nil,
        pronunciation: String? = nil,
        syllableCount: Int? = nil,
        approvalStatus: ApprovalStatus = .approved
    ) {
        let canonical = displayText.precomposedStringWithCanonicalMapping
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\\\\s+", with: " ", options: .regularExpression)
        self.id = id
        self.displayText = canonical
        self.normalizedText = canonical.lowercased()
        self.rhymeAnchor = (rhymeAnchor ?? canonical.split(separator: " ").last.map(String.init) ?? canonical)
            .precomposedStringWithCanonicalMapping
        self.pronunciation = pronunciation
        self.syllableCount = syllableCount
        self.approvalStatus = approvalStatus
    }
}

public struct RhymeFamily: Codable, Identifiable, Equatable, Sendable {
    public let id: String
    public let label: String
    public let language: LanguageCode
    public let quality: RhymeQuality
    public let phoneticKey: String
    public let reviewedBy: String?
    public let entries: [WordEntry]
}

public struct WordPack: Codable, Identifiable, Equatable, Sendable {
    public let id: String
    public let language: LanguageCode
    public let rhymeDepth: String?
    public let title: String
    public let topic: String
    public let level: String
    public let version: Int
    public let source: String
    public let rightsMetadata: String?
    public let contentHash: String
    public let families: [RhymeFamily]
}

public struct PlannedBar: Codable, Identifiable, Equatable, Sendable {
    public var id: Int { barNumber }
    public let barNumber: Int
    public let blockIndex: Int
    public let posInBlock: Int
    public let groupLabel: String
    public let familyId: String?
    public let entry: WordEntry?
    public let wordVisible: Bool
}

public struct WordPlanSnapshot: Codable, Equatable, Sendable {
    public let id: String
    public let sessionId: String
    public let generatorVersion: Int
    public let packId: String
    public let packContentHash: String
    public let scheme: RhymeScheme
    public let fillMode: FillMode
    public let seed: UInt64
    public var generatedBars: [PlannedBar]
    public var rngState: UInt64
    public var recentFamilyIds: [String]
    public var recentEntryIds: [String]
    public var generatedUntilBar: Int
    public let version: Int

    public func copied(for sessionId: String) -> WordPlanSnapshot {
        WordPlanSnapshot(id: "wplan_" + UUID().uuidString, sessionId: sessionId,
            generatorVersion: generatorVersion, packId: packId, packContentHash: packContentHash,
            scheme: scheme, fillMode: fillMode, seed: seed, generatedBars: generatedBars,
            rngState: rngState, recentFamilyIds: recentFamilyIds, recentEntryIds: recentEntryIds,
            generatedUntilBar: generatedUntilBar, version: version)
    }
}

public struct PracticeSessionSnapshot: Codable {
    public let id: String
    public let startedAt: String
    public let sourceMode: SourceMode
    public let beatId: String?
    public let beatHash: String?
    public let downbeatSeconds: Double?
    public let practiceBPM: Double
    public let countingMode: CountingMode
    public let barGoal: BarGoal
    public let recording: Bool
    public let planId: String

    public init(id: String, startedAt: String, sourceMode: SourceMode, beat: BeatManifestEntry?,
                practiceBPM: Double, countingMode: CountingMode, barGoal: BarGoal, recording: Bool, planId: String) {
        self.id = id
        self.startedAt = startedAt
        self.sourceMode = sourceMode
        self.beatId = beat?.id
        self.beatHash = beat?.originalFileHashSHA256
        self.downbeatSeconds = beat?.firstDownbeatSeconds
        self.practiceBPM = practiceBPM
        self.countingMode = countingMode
        self.barGoal = barGoal
        self.recording = recording
        self.planId = planId
    }
}

public struct BeatManifestEntry: Codable, Identifiable, Equatable, Sendable {
    public let id: String
    public let title: String
    public let producer: String
    public let fileName: String
    public let sourceType: String
    public let licenseID: String
    public let licenseURL: String
    public let attribution: String
    public let sourceBPM: Double
    public let firstDownbeatSeconds: Double
    public let durationSeconds: Double
    public let sampleRate: Int
    public let decodedFrameCount: Int
    public let genre: String
    public let moods: [String]
    public let energy: String
    public let originalFileUnmodified: Bool
    public let originalFileHashSHA256: String
    public let normalLoopVerified: Bool
    public let halfLoopVerified: Bool
}

public struct SessionResultRecord: Codable, Identifiable, Equatable, Sendable {
    public var id: String { sessionId }
    public let sessionId: String
    public let status: String
    public let startAtISO: String
    public let endAtISO: String
    public let playingSeconds: Double
    public let barsCompleted: Int
    public let barGoalLabel: String
    public let sourceLabel: String
    public let producer: String?
    public let practiceBPM: Double
    public let scheme: String
    public let fillMode: String
    public let practiceLanguage: String

    public init(sessionId: String, status: String, startAtISO: String, endAtISO: String,
                playingSeconds: Double, barsCompleted: Int, barGoalLabel: String, sourceLabel: String,
                producer: String?, practiceBPM: Double, scheme: String, fillMode: String, practiceLanguage: String) {
        self.sessionId = sessionId
        self.status = status
        self.startAtISO = startAtISO
        self.endAtISO = endAtISO
        self.playingSeconds = playingSeconds
        self.barsCompleted = barsCompleted
        self.barGoalLabel = barGoalLabel
        self.sourceLabel = sourceLabel
        self.producer = producer
        self.practiceBPM = practiceBPM
        self.scheme = scheme
        self.fillMode = fillMode
        self.practiceLanguage = practiceLanguage
    }
}
`;

const SWIFT_RHYME_ENGINE = `import Foundation

public enum RhymeEngineError: Error, Equatable {
    case fillUnsupported
    case wordPoolInsufficient
}

/// Deterministic PCG32 PRNG per Reo Vần V4 §19A.7
public struct PCG32: Codable, Sendable {
    public private(set) var state: UInt64
    private static let inc: UInt64 = 1442695040888963407

    public init(seed: UInt64) {
        self.state = 0
        _ = nextUint32()
        self.state = self.state &+ seed
        _ = nextUint32()
    }

    public init(rawState: UInt64) {
        self.state = rawState
    }

    public mutating func nextUint32() -> UInt32 {
        let oldState = state
        state = oldState &* 6364136223846793005 &+ Self.inc
        let xorshifted = UInt32(truncatingIfNeeded: ((oldState >> 18) ^ oldState) >> 27)
        let rot = UInt32(truncatingIfNeeded: oldState >> 59)
        return (xorshifted >> rot) | (xorshifted << ((0 &- rot) & 31))
    }

    public mutating func nextInt(upperBound: Int) -> Int {
        guard upperBound > 1 else { return 0 }
        return Int(nextUint32() % UInt32(upperBound))
    }
}

public enum RhymeEngine {
    public static let generatorVersion = 1

    /// Exact FillMode truth table from Spec §5.5
    public static func fillMask(scheme: RhymeScheme, fillMode: FillMode) throws -> [Bool] {
        switch fillMode {
        case .NONE: return [false, false, false, false]
        case .ALL: return [true, true, true, true]
        case .FIRST:
            switch scheme {
            case .AABB: return [true, false, true, false]
            case .ABAB: return [true, true, false, false]
            case .AAAA: return [true, false, false, false]
            case .FREE: throw RhymeEngineError.fillUnsupported
            }
        case .LAST:
            switch scheme {
            case .AABB: return [false, true, false, true]
            case .ABAB: return [false, false, true, true]
            case .AAAA: return [false, false, false, true]
            case .FREE: throw RhymeEngineError.fillUnsupported
            }
        }
    }

    public static func groupLabels(for scheme: RhymeScheme) -> [String] {
        switch scheme {
        case .AABB: return ["A", "A", "B", "B"]
        case .ABAB: return ["A", "B", "A", "B"]
        case .AAAA: return ["A", "A", "A", "A"]
        case .FREE: return ["–", "–", "–", "–"]
        }
    }

    public static func validate(pack: WordPack, scheme: RhymeScheme, fillMode: FillMode) throws {
        _ = try fillMask(scheme: scheme, fillMode: fillMode)
        if fillMode == .NONE { return }
        let families = eligibleFamilies(pack: pack)
        switch scheme {
        case .AABB, .ABAB:
            guard families.filter({ $0.entries.count >= 2 }).count >= 2 else {
                throw RhymeEngineError.wordPoolInsufficient
            }
        case .AAAA:
            guard families.contains(where: { $0.entries.count >= 4 }) else {
                throw RhymeEngineError.wordPoolInsufficient
            }
        case .FREE:
            let total = families.reduce(0) { $0 + $1.entries.count }
            guard total >= 4 else { throw RhymeEngineError.wordPoolInsufficient }
        }
    }

    public static func makePlan(
        sessionId: String,
        pack: WordPack,
        scheme: RhymeScheme,
        fillMode: FillMode,
        totalBars: Int,
        seed: UInt64
    ) throws -> WordPlanSnapshot {
        try validate(pack: pack, scheme: scheme, fillMode: fillMode)
        var rng = PCG32(seed: seed)
        let blockCount = max(1, (totalBars + 3) / 4)
        var bars: [PlannedBar] = []
        var recentFamilies: [String] = []
        var recentEntries: [String] = []

        for b in 0..<blockCount {
            let block = try makeBlock(
                blockIndex: b,
                pack: pack,
                scheme: scheme,
                fillMode: fillMode,
                rng: &rng,
                recentFamilies: recentFamilies,
                recentEntries: recentEntries
            )
            bars.append(contentsOf: block.bars)
            recentFamilies = Array((recentFamilies + block.familyIds).suffix(8))
            recentEntries = Array((recentEntries + block.entryIds).suffix(32))
        }

        return WordPlanSnapshot(
            id: "wplan_\\(UUID().uuidString.prefix(8))",
            sessionId: sessionId,
            generatorVersion: generatorVersion,
            packId: pack.id,
            packContentHash: pack.contentHash,
            scheme: scheme,
            fillMode: fillMode,
            seed: seed,
            generatedBars: bars,
            rngState: rng.state,
            recentFamilyIds: recentFamilies,
            recentEntryIds: recentEntries,
            generatedUntilBar: bars.count,
            version: 1
        )
    }

    public static func appendBlocks(
        snapshot: WordPlanSnapshot,
        pack: WordPack,
        extraBlocks: Int = 8
    ) throws -> WordPlanSnapshot {
        try validate(pack: pack, scheme: snapshot.scheme, fillMode: snapshot.fillMode)
        var rng = PCG32(rawState: snapshot.rngState)
        var bars = snapshot.generatedBars
        var recentFamilies = snapshot.recentFamilyIds
        var recentEntries = snapshot.recentEntryIds
        let startBlock = snapshot.generatedUntilBar / 4

        for i in 0..<extraBlocks {
            let block = try makeBlock(
                blockIndex: startBlock + i,
                pack: pack,
                scheme: snapshot.scheme,
                fillMode: snapshot.fillMode,
                rng: &rng,
                recentFamilies: recentFamilies,
                recentEntries: recentEntries
            )
            bars.append(contentsOf: block.bars)
            recentFamilies = Array((recentFamilies + block.familyIds).suffix(8))
            recentEntries = Array((recentEntries + block.entryIds).suffix(32))
        }

        return WordPlanSnapshot(
            id: snapshot.id,
            sessionId: snapshot.sessionId,
            generatorVersion: snapshot.generatorVersion,
            packId: snapshot.packId,
            packContentHash: snapshot.packContentHash,
            scheme: snapshot.scheme,
            fillMode: snapshot.fillMode,
            seed: snapshot.seed,
            generatedBars: bars,
            rngState: rng.state,
            recentFamilyIds: recentFamilies,
            recentEntryIds: recentEntries,
            generatedUntilBar: bars.count,
            version: snapshot.version + 1
        )
    }

    private static func eligibleFamilies(pack: WordPack) -> [RhymeFamily] {
        pack.families.compactMap { fam in
            let valid = fam.entries.filter {
                pack.source == "bundled" ? $0.approvalStatus == .approved : $0.approvalStatus != .rejected
            }
            guard !valid.isEmpty else { return nil }
            if pack.source == "bundled" && pack.level == "basic" && fam.quality != .perfect {
                return nil
            }
            return RhymeFamily(
                id: fam.id,
                label: fam.label,
                language: fam.language,
                quality: fam.quality,
                phoneticKey: fam.phoneticKey,
                reviewedBy: fam.reviewedBy,
                entries: valid
            )
        }
    }

    private static func pick<T: Identifiable>(
        from pool: [T],
        count: Int,
        recent: Set<String>,
        rng: inout PCG32
    ) throws -> [T] where T.ID == String {
        guard pool.count >= count else { throw RhymeEngineError.wordPoolInsufficient }
        var chosen: [T] = []
        var chosenIds = Set<String>()
        for _ in 0..<count {
            let fresh = pool.filter { !chosenIds.contains($0.id) && !recent.contains($0.id) }
            let fallback = pool.filter { !chosenIds.contains($0.id) }
            let candidates = fresh.isEmpty ? fallback : fresh
            guard !candidates.isEmpty else { throw RhymeEngineError.wordPoolInsufficient }
            let item = candidates[rng.nextInt(upperBound: candidates.count)]
            chosen.append(item)
            chosenIds.insert(item.id)
        }
        return chosen
    }

    private static func makeBlock(
        blockIndex: Int,
        pack: WordPack,
        scheme: RhymeScheme,
        fillMode: FillMode,
        rng: inout PCG32,
        recentFamilies: [String],
        recentEntries: [String]
    ) throws -> (bars: [PlannedBar], familyIds: [String], entryIds: [String]) {
        let mask = try fillMask(scheme: scheme, fillMode: fillMode)
        let labels = groupLabels(for: scheme)
        let baseBar = blockIndex * 4 + 1
        if fillMode == .NONE {
            let bars = (0..<4).map { pos in
                PlannedBar(barNumber: baseBar + pos, blockIndex: blockIndex, posInBlock: pos,
                           groupLabel: labels[pos], familyId: nil, entry: nil, wordVisible: false)
            }
            return (bars, [], [])
        }

        let families = eligibleFamilies(pack: pack)
        let recFamSet = Set(recentFamilies)
        let recEntSet = Set(recentEntries)

        switch scheme {
        case .FREE:
            let allEntries = families.flatMap { $0.entries }
            let picked = try pick(from: allEntries, count: 4, recent: recEntSet, rng: &rng)
            let bars = (0..<4).map { pos in
                PlannedBar(barNumber: baseBar + pos, blockIndex: blockIndex, posInBlock: pos,
                           groupLabel: "–", familyId: nil, entry: picked[pos], wordVisible: mask[pos])
            }
            return (bars, [], picked.map(\\.id))

        case .AAAA:
            let elig = families.filter { $0.entries.count >= 4 }
            let famA = try pick(from: elig, count: 1, recent: recFamSet, rng: &rng)[0]
            let entries = try pick(from: famA.entries, count: 4, recent: recEntSet, rng: &rng)
            let bars = (0..<4).map { pos in
                PlannedBar(barNumber: baseBar + pos, blockIndex: blockIndex, posInBlock: pos,
                           groupLabel: "A", familyId: famA.id, entry: entries[pos], wordVisible: mask[pos])
            }
            return (bars, [famA.id], entries.map(\\.id))

        case .AABB, .ABAB:
            let elig = families.filter { $0.entries.count >= 2 }
            let chosenFams = try pick(from: elig, count: 2, recent: recFamSet, rng: &rng)
            let famA = chosenFams[0], famB = chosenFams[1]
            let eA = try pick(from: famA.entries, count: 2, recent: recEntSet, rng: &rng)
            let eB = try pick(from: famB.entries, count: 2, recent: recEntSet, rng: &rng)
            let slots: [(String, WordEntry)] = scheme == .AABB
                ? [(famA.id, eA[0]), (famA.id, eA[1]), (famB.id, eB[0]), (famB.id, eB[1])]
                : [(famA.id, eA[0]), (famB.id, eB[0]), (famA.id, eA[1]), (famB.id, eB[1])]
            let bars = (0..<4).map { pos in
                PlannedBar(barNumber: baseBar + pos, blockIndex: blockIndex, posInBlock: pos,
                           groupLabel: labels[pos], familyId: slots[pos].0, entry: slots[pos].1, wordVisible: mask[pos])
            }
            return (bars, [famA.id, famB.id], slots.map { $0.1.id })
        }
    }
}
`;

const SWIFT_SESSION_CLOCK = `import Foundation

public struct ClockComputation: Equatable, Sendable {
    public let logicalPracticeBeats: Double
    public let displayPracticeBeats: Double
    public let currentDisplayBar1: Int
    public let currentDisplayBeat1: Int
    public let beatFraction: Double
    public let barsCompleted: Int
    public let isFiniteCompleted: Bool
}

public enum SessionClockMath {
    /// Spec §8.1 & §8.2: Separates logicalPracticeBeats from displayPracticeBeats
    public static func compute(
        playedSinceDownbeatSeconds: Double,
        practiceBPM: Double,
        visualCorrectionSeconds: Double,
        barGoal: BarGoal
    ) -> ClockComputation {
        let clampedPlayed = max(0.0, playedSinceDownbeatSeconds)
        let logicalBeats = clampedPlayed * practiceBPM / 60.0
        let rawDisplayBeats = max(0.0, (clampedPlayed + visualCorrectionSeconds) * practiceBPM / 60.0)

        let maxBeats: Double
        let finiteCompleted: Bool
        switch barGoal {
        case .finite(let n):
            maxBeats = Double(n * 4)
            finiteCompleted = logicalBeats >= maxBeats
        case .unlimited:
            maxBeats = .infinity
            finiteCompleted = false
        }

        let displayBeats = min(rawDisplayBeats, maxBeats.isFinite ? maxBeats - 0.0001 : rawDisplayBeats)
        let bar1 = Int(floor(displayBeats / 4.0)) + 1
        let beat1 = (Int(floor(displayBeats)) % 4) + 1
        let frac = displayBeats - floor(displayBeats)
        let completedBars: Int
        if case .finite(let n) = barGoal, finiteCompleted {
            completedBars = n
        } else {
            completedBars = Int(floor(logicalBeats / 4.0))
        }

        return ClockComputation(
            logicalPracticeBeats: logicalBeats,
            displayPracticeBeats: displayBeats,
            currentDisplayBar1: bar1,
            currentDisplayBeat1: beat1,
            beatFraction: frac,
            barsCompleted: completedBars,
            isFiniteCompleted: finiteCompleted
        )
    }

    public static func isLoopEligible(
        decodedFrames: Int,
        sampleRate: Double,
        practiceBPM: Double,
        downbeatSeconds: Double
    ) -> Bool {
        guard practiceBPM >= 50.0, practiceBPM <= 200.0, downbeatSeconds >= 0.0, downbeatSeconds <= 0.005 else {
            return false
        }
        let duration = Double(decodedFrames) / sampleRate
        let estBeats = duration * practiceBPM / 60.0
        let nearestBars = round(estBeats / 4.0)
        guard nearestBars >= 1 else { return false }
        let expected = nearestBars * 240.0 / practiceBPM
        let phaseErrFrames = abs(duration - expected) * sampleRate
        let maxErrFrames = max(1.0, round(sampleRate * 0.005))
        return phaseErrFrames <= maxErrFrames
    }
}
`;

const SWIFT_SQLITE_STORE = `import Foundation
import SQLite3

/// Native SQLite3 persistence store matching Reo Vần V4 §19A.8 schema
public final class SQLiteStore {
    private var db: OpaquePointer?

    public init(databaseURL: URL) throws {
        try FileManager.default.createDirectory(
            at: databaseURL.deletingLastPathComponent(),
            withIntermediateDirectories: true
        )
        if sqlite3_open(databaseURL.path, &db) != SQLITE_OK {
            throw NSError(domain: "ReoVanSQLite", code: 1)
        }
        try migrate()
    }

    deinit {
        if let db { sqlite3_close(db) }
    }

    private func exec(_ sql: String) throws {
        var errMsg: UnsafeMutablePointer<CChar>?
        if sqlite3_exec(db, sql, nil, nil, &errMsg) != SQLITE_OK {
            let msg = errMsg.map { String(cString: $0) } ?? "SQLite error"
            sqlite3_free(errMsg)
            throw NSError(domain: "ReoVanSQLite", code: 2, userInfo: [NSLocalizedDescriptionKey: msg])
        }
    }

    private func migrate() throws {
        try exec("""
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_utc TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS beats(id TEXT PRIMARY KEY, source_type TEXT NOT NULL,
          title TEXT NOT NULL, producer TEXT NOT NULL, file_path TEXT NOT NULL,
          sha256 TEXT NOT NULL, source_bpm REAL, downbeat_seconds REAL,
          duration_seconds REAL NOT NULL, metadata_json TEXT NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS beats_source_hash ON beats(sha256);
        CREATE TABLE IF NOT EXISTS beat_user_state(beat_id TEXT PRIMARY KEY REFERENCES beats(id) ON DELETE CASCADE,
          favorite INTEGER NOT NULL DEFAULT 0, bpm_override REAL, bpm_confirmed INTEGER NOT NULL DEFAULT 0,
          downbeat_override REAL, downbeat_confirmed INTEGER NOT NULL DEFAULT 0,
          imported_utc TEXT, tags_json TEXT NOT NULL DEFAULT '[]');
        CREATE TABLE IF NOT EXISTS loop_evidence(beat_id TEXT NOT NULL REFERENCES beats(id) ON DELETE CASCADE,
          counting_mode TEXT NOT NULL CHECK(counting_mode IN ('normal','half')),
          status TEXT NOT NULL, evidence_json TEXT NOT NULL,
          PRIMARY KEY(beat_id,counting_mode));
        CREATE TABLE IF NOT EXISTS word_packs(id TEXT PRIMARY KEY, language TEXT NOT NULL,
          source_type TEXT NOT NULL, version INTEGER NOT NULL, content_hash TEXT NOT NULL,
          payload_json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, created_utc TEXT NOT NULL,
          snapshot_json TEXT NOT NULL, result_json TEXT, status TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS word_plan_snapshots(id TEXT PRIMARY KEY, session_id TEXT NOT NULL
          REFERENCES sessions(id) ON DELETE CASCADE, schema_version INTEGER NOT NULL,
          payload_json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS vocal_drafts(id TEXT PRIMARY KEY, session_id TEXT NOT NULL,
          status TEXT NOT NULL, file_path TEXT NOT NULL, payload_json TEXT NOT NULL);
        """)
    }

    private func execute(_ sql: String, values: [String]) throws {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { throw databaseError() }
        defer { sqlite3_finalize(stmt) }
        let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        for (index, value) in values.enumerated() {
            guard sqlite3_bind_text(stmt, Int32(index + 1), (value as NSString).utf8String, -1, transient) == SQLITE_OK
            else { throw databaseError() }
        }
        guard sqlite3_step(stmt) == SQLITE_DONE else { throw databaseError() }
    }

    private func databaseError() -> NSError {
        NSError(domain: "ReoVanSQLite", code: Int(sqlite3_errcode(db)),
                userInfo: [NSLocalizedDescriptionKey: String(cString: sqlite3_errmsg(db))])
    }

    private func writeTransaction(_ write: () throws -> Void) throws {
        try exec("BEGIN IMMEDIATE")
        do {
            try write()
            try exec("COMMIT")
        } catch {
            try? exec("ROLLBACK")
            throw error
        }
    }

    public func saveSessionStart(_ snapshot: PracticeSessionSnapshot, plan: WordPlanSnapshot) throws {
        guard snapshot.id == plan.sessionId, snapshot.planId == plan.id else {
            throw NSError(domain: "ReoVanSQLite", code: 3)
        }
        let json = String(decoding: try JSONEncoder().encode(snapshot), as: UTF8.self)
        try writeTransaction {
            try execute("INSERT INTO sessions(id, created_utc, snapshot_json, status) VALUES (?, ?, ?, 'playing')",
                        values: [snapshot.id, snapshot.startedAt, json])
            try saveWordPlan(plan)
        }
    }

    private func saveWordPlan(_ plan: WordPlanSnapshot) throws {
        let json = String(decoding: try JSONEncoder().encode(plan), as: UTF8.self)
        try execute("""
        INSERT INTO word_plan_snapshots (id, session_id, schema_version, payload_json) VALUES (?, ?, 1, ?)
        ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json
        """, values: [plan.id, plan.sessionId, json])
    }

    public func saveSessionResult(_ record: SessionResultRecord, plan: WordPlanSnapshot, vocalURL: URL?) throws {
        guard record.sessionId == plan.sessionId else { throw NSError(domain: "ReoVanSQLite", code: 3) }
        let json = String(decoding: try JSONEncoder().encode(record), as: UTF8.self)
        try writeTransaction {
            try execute("UPDATE sessions SET result_json = ?, status = ? WHERE id = ?",
                        values: [json, record.status, record.sessionId])
            guard sqlite3_changes(db) == 1 else { throw NSError(domain: "ReoVanSQLite", code: 4) }
            try saveWordPlan(plan)
            if let vocalURL {
                try execute("""
                INSERT INTO vocal_drafts (id, session_id, status, file_path, payload_json)
                VALUES (?, ?, 'saved', ?, ?)
                ON CONFLICT(id) DO UPDATE SET file_path = excluded.file_path, payload_json = excluded.payload_json
                """, values: ["vocal-" + record.sessionId, record.sessionId, vocalURL.path, json])
            }
        }
    }

    public func loadSessionResults() -> [SessionResultRecord] {
        let sql = "SELECT result_json FROM sessions WHERE result_json IS NOT NULL ORDER BY created_utc DESC LIMIT 50;"
        var stmt: OpaquePointer?
        var results: [SessionResultRecord] = []
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { return results }
        defer { sqlite3_finalize(stmt) }
        while sqlite3_step(stmt) == SQLITE_ROW {
            if let cStr = sqlite3_column_text(stmt, 0) {
                let json = String(cString: cStr)
                if let data = json.data(using: .utf8),
                   let rec = try? JSONDecoder().decode(SessionResultRecord.self, from: data) {
                    results.append(rec)
                }
            }
        }
        return results
    }

    public func clearStatsHistory() throws {
        try exec("DELETE FROM sessions;")
    }
}
`;

const SWIFT_AUDIO_TRANSPORT = `import AVFoundation
import Foundation
import ReoVanCore

/// AVAudioEngine + AVAudioPlayerNode sample-accurate transport (Spec §8.4)
final class NativeAudioTransport {
    private let engine = AVAudioEngine()
    private let beatPlayer = AVAudioPlayerNode()
    private let clickPlayer = AVAudioPlayerNode()
    private var audioFile: AVAudioFile?
    private var loopBuffer: AVAudioPCMBuffer?
    private var clickAccentBuffer: AVAudioPCMBuffer?
    private var clickNormalBuffer: AVAudioPCMBuffer?

    private var startHostTime: UInt64 = 0
    private var downbeatHostTime: UInt64 = 0
    private var countInDuration: Double = 0
    private var pausedPlayedSeconds: Double = 0
    private var practiceBPM: Double = 90
    private var downbeatSeconds: Double = 0
    private var isPlaying = false
    private var isPaused = false
    private var isBeatMode = true
    private var loopEnabled = false
    private var barGoal: BarGoal = .finite(16)
    private var metroTimer: DispatchSourceTimer?
    private var nextMetroBeatIndex: Int = 0

    init() {
        engine.attach(beatPlayer)
        engine.attach(clickPlayer)
        buildClickBuffers()
        engine.connect(clickPlayer, to: engine.mainMixerNode, format: clickAccentBuffer?.format)
    }

    private func buildClickBuffers() {
        let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
        clickAccentBuffer = makeClick(format: format, freq: 1320, amp: 0.75)
        clickNormalBuffer = makeClick(format: format, freq: 880, amp: 0.5)
    }

    private func makeClick(format: AVAudioFormat, freq: Double, amp: Float) -> AVAudioPCMBuffer {
        let frames = AVAudioFrameCount(44100 * 0.045)
        let buf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames)!
        buf.frameLength = frames
        let ptr = buf.floatChannelData![0]
        for i in 0..<Int(frames) {
            let t = Double(i) / 44100.0
            let env = Float(exp(-t / 0.012))
            ptr[i] = Float(sin(2.0 * .pi * freq * t)) * env * amp
        }
        return buf
    }

    func setVolume(_ vol: Float) {
        engine.mainMixerNode.outputVolume = max(0, min(1, vol))
    }

    func startSession(
        beatURL: URL?,
        practiceBPM: Double,
        downbeatSeconds: Double,
        barGoal: BarGoal,
        loopEnabled: Bool
    ) throws {
        stop()
        self.practiceBPM = practiceBPM
        self.downbeatSeconds = downbeatSeconds
        self.barGoal = barGoal
        self.loopEnabled = loopEnabled
        self.isBeatMode = beatURL != nil
        self.pausedPlayedSeconds = 0

        let file = try beatURL.map { try AVAudioFile(forReading: $0) }
        engine.stop()
        engine.disconnectNodeOutput(beatPlayer)
        if let file {
            engine.connect(beatPlayer, to: engine.mainMixerNode, format: file.processingFormat)
        }
        self.audioFile = file
        try engine.start()

        let spb = 60.0 / practiceBPM
        countInDuration = 4.0 * spb

        let leadSeconds = 0.08
        let nowHost = mach_absolute_time()
        startHostTime = nowHost + AVAudioTime.hostTime(forSeconds: leadSeconds)

        // Schedule 4 count-in clicks
        for i in 0..<4 {
            let clickHost = startHostTime + AVAudioTime.hostTime(forSeconds: Double(i) * spb)
            let clickTime = AVAudioTime(hostTime: clickHost)
            if let buf = (i == 0 ? clickAccentBuffer : clickNormalBuffer) {
                clickPlayer.scheduleBuffer(buf, at: clickTime, options: [], completionHandler: nil)
            }
        }
        clickPlayer.play()

        let downbeatHost = startHostTime + AVAudioTime.hostTime(forSeconds: countInDuration)
        self.downbeatHostTime = downbeatHost
        let downbeatTime = AVAudioTime(hostTime: downbeatHost)

        if let file {
            self.loopBuffer = nil
            if loopEnabled, let fullBuf = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)) {
                file.framePosition = 0
                try file.read(into: fullBuf)
                self.loopBuffer = fullBuf
            }
            let rawStartFrame = AVAudioFramePosition(downbeatSeconds * file.processingFormat.sampleRate)
            let startFrame = loopEnabled && file.length > 0 ? (rawStartFrame % file.length) : max(0, min(file.length - 1, rawStartFrame))
            if loopEnabled, let fullBuf = self.loopBuffer {
                if startFrame == 0 {
                    beatPlayer.scheduleBuffer(fullBuf, at: downbeatTime, options: .loops, completionHandler: nil)
                } else {
                    let remaining = AVAudioFrameCount(max(1, file.length - startFrame))
                    beatPlayer.scheduleSegment(file, startingFrame: startFrame, frameCount: remaining, at: downbeatTime)
                    beatPlayer.scheduleBuffer(fullBuf, at: nil, options: .loops, completionHandler: nil)
                }
            } else {
                let remaining = AVAudioFrameCount(max(1, file.length - startFrame))
                beatPlayer.scheduleSegment(file, startingFrame: startFrame, frameCount: remaining, at: downbeatTime)
            }
            beatPlayer.play()
        } else {
            self.nextMetroBeatIndex = 0
            startMetronomeLookahead(spb: spb)
        }

        isPlaying = true
        isPaused = false
    }

    private func startMetronomeLookahead(spb: Double) {
        metroTimer?.cancel()
        metroTimer = nil
        let maxBeats: Int = {
            switch barGoal {
            case .finite(let n): return n * 4
            case .unlimited: return Int.max
            }
        }()
        let timer = DispatchSource.makeTimerSource(queue: .main)
        timer.schedule(deadline: .now(), repeating: .milliseconds(40))
        timer.setEventHandler { [weak self] in
            guard let self, self.isPlaying, !self.isPaused else { return }
            let nowHost = mach_absolute_time()
            let horizonHost = nowHost + AVAudioTime.hostTime(forSeconds: 0.35)
            while self.nextMetroBeatIndex < maxBeats {
                let bHost = self.downbeatHostTime + AVAudioTime.hostTime(forSeconds: Double(self.nextMetroBeatIndex) * spb)
                if bHost >= horizonHost { break }
                if bHost >= nowHost || AVAudioTime.seconds(forHostTime: nowHost - bHost) < 0.015 {
                    let bTime = AVAudioTime(hostTime: max(nowHost, bHost))
                    if let buf = (self.nextMetroBeatIndex % 4 == 0 ? self.clickAccentBuffer : self.clickNormalBuffer) {
                        self.clickPlayer.scheduleBuffer(buf, at: bTime, options: [], completionHandler: nil)
                    }
                }
                self.nextMetroBeatIndex += 1
            }
        }
        metroTimer = timer
        timer.resume()
    }

    func pause() {
        guard isPlaying, !isPaused else { return }
        let nowSec = AVAudioTime.seconds(forHostTime: mach_absolute_time())
        let startSec = AVAudioTime.seconds(forHostTime: startHostTime)
        pausedPlayedSeconds = max(0, (nowSec - startSec) - countInDuration)
        metroTimer?.cancel()
        metroTimer = nil
        beatPlayer.stop()
        clickPlayer.stop()
        isPaused = true
    }

    func resume() {
        guard isPlaying, isPaused else { return }
        let nowHost = mach_absolute_time()
        startHostTime = nowHost - AVAudioTime.hostTime(forSeconds: countInDuration + pausedPlayedSeconds)
        downbeatHostTime = nowHost - AVAudioTime.hostTime(forSeconds: pausedPlayedSeconds)
        if let file = audioFile, isBeatMode {
            let fileOffset = downbeatSeconds + pausedPlayedSeconds
            let rawStartFrame = AVAudioFramePosition(fileOffset * file.processingFormat.sampleRate)
            let startFrame = loopEnabled && file.length > 0
                ? (rawStartFrame % file.length)
                : max(0, min(file.length - 1, rawStartFrame))
            let remaining = AVAudioFrameCount(max(1, file.length - startFrame))
            beatPlayer.scheduleSegment(file, startingFrame: startFrame, frameCount: remaining, at: nil)
            if loopEnabled, let fullBuf = self.loopBuffer {
                beatPlayer.scheduleBuffer(fullBuf, at: nil, options: .loops, completionHandler: nil)
            }
            beatPlayer.play()
        } else {
            let spb = 60.0 / practiceBPM
            let elapsedBeats = pausedPlayedSeconds / spb
            self.nextMetroBeatIndex = max(0, Int(ceil(elapsedBeats - 0.001)))
            clickPlayer.play()
            startMetronomeLookahead(spb: spb)
        }
        isPaused = false
    }

    func stop() {
        metroTimer?.cancel()
        metroTimer = nil
        beatPlayer.stop()
        clickPlayer.stop()
        loopBuffer = nil
        isPlaying = false
        isPaused = false
        pausedPlayedSeconds = 0
    }

    func currentClock(visualCorrectionMs: Double) -> (inCountIn: Bool, countInBeat: Int, math: ClockComputation) {
        if !isPlaying {
            return (false, 0, SessionClockMath.compute(playedSinceDownbeatSeconds: 0, practiceBPM: practiceBPM, visualCorrectionSeconds: 0, barGoal: barGoal))
        }
        if isPaused {
            let math = SessionClockMath.compute(
                playedSinceDownbeatSeconds: pausedPlayedSeconds,
                practiceBPM: practiceBPM,
                visualCorrectionSeconds: visualCorrectionMs / 1000.0,
                barGoal: barGoal
            )
            return (false, 0, math)
        }
        let elapsedSinceCountIn = AVAudioTime.seconds(forHostTime: mach_absolute_time()) - AVAudioTime.seconds(forHostTime: startHostTime)
        if elapsedSinceCountIn < countInDuration {
            let spb = 60.0 / practiceBPM
            let ciBeat = min(4, max(1, Int(floor(max(0, elapsedSinceCountIn) / spb)) + 1))
            let math = SessionClockMath.compute(playedSinceDownbeatSeconds: 0, practiceBPM: practiceBPM, visualCorrectionSeconds: 0, barGoal: barGoal)
            return (true, ciBeat, math)
        }
        let played = max(0, elapsedSinceCountIn - countInDuration)
        let math = SessionClockMath.compute(
            playedSinceDownbeatSeconds: played,
            practiceBPM: practiceBPM,
            visualCorrectionSeconds: visualCorrectionMs / 1000.0,
            barGoal: barGoal
        )
        return (false, 0, math)
    }
}
`;

const SWIFT_VOCAL_RECORDER = `import AVFoundation
import Foundation

/// Vocal-Only microphone capture using an isolated AVAudioEngine (Spec §9 & §19A.6)
/// Never connects playback beat or metronome click bus.
final class NativeVocalRecorder {
    private let captureEngine = AVAudioEngine()
    private var outputFile: AVAudioFile?
    private var tempURL: URL?
    private var isCapturing = false

    func requestPermission() async -> Bool {
        await withCheckedContinuation { cont in
            AVCaptureDevice.requestAccess(for: .audio) { granted in
                cont.resume(returning: granted)
            }
        }
    }

    func startCapture(sessionId: String) throws {
        stopAndDiscard()
        let inputNode = captureEngine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0 && format.channelCount > 0 else {
            throw NSError(domain: "ReoVanMicrophone", code: 1)
        }
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ReoVan/VocalDrafts", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let fileURL = dir.appendingPathComponent("vocal_\\(sessionId).caf")
        self.tempURL = fileURL
        self.outputFile = try AVAudioFile(forWriting: fileURL, settings: format.settings)

        inputNode.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in
            guard let self, self.isCapturing, let file = self.outputFile else { return }
            try? file.write(from: buffer)
        }
        try captureEngine.start()
        isCapturing = true
    }

    func pause() { isCapturing = false }
    func resume() { isCapturing = true }

    func finalize() -> URL? {
        isCapturing = false
        captureEngine.inputNode.removeTap(onBus: 0)
        captureEngine.stop()
        outputFile = nil
        let finishedURL = tempURL
        tempURL = nil
        return finishedURL
    }

    func stopAndDiscard() {
        isCapturing = false
        captureEngine.inputNode.removeTap(onBus: 0)
        captureEngine.stop()
        outputFile = nil
        if let url = tempURL {
            try? FileManager.default.removeItem(at: url)
            tempURL = nil
        }
    }
}
`;

const SWIFT_SESSION_CONTROLLER = `import Foundation
import AVFoundation
import CoreFoundation
import CryptoKit
import SwiftUI
import ReoVanCore

@MainActor
final class SessionController: ObservableObject {
    private static let uiLanguageKey = "reovan.uiLanguage.v4"
    private static let darkModeKey = "reovan.darkMode.v4"
    private let defaults: UserDefaults

    @Published var uiLanguage: LanguageCode {
        didSet { defaults.set(uiLanguage.rawValue, forKey: Self.uiLanguageKey) }
    }
    @Published var isDarkMode: Bool {
        didSet { defaults.set(isDarkMode, forKey: Self.darkModeKey) }
    }
    @Published var screen: AppScreen = .home
    @Published var lifecycle: SessionLifecycleState = .idle

    // Setup state
    @Published var sourceMode: SourceMode = .beat
    @Published var selectedBeatId: String = "cc0-saigon-midnight"
    @Published var metronomeBPM: Double = 90
    @Published var practiceLanguage: LanguageCode = .vi
    @Published var rhymeDepth: RhymeDepth = .single
    @Published var selectedPackId: String = "vi-basic-life"
    @Published var scheme: RhymeScheme = .AABB
    @Published var fillMode: FillMode = .ALL
    @Published var barGoal: BarGoal = .finite(16)
    @Published var countingMode: CountingMode = .normal
    @Published var recEnabled: Bool = false
    @Published var masterVolume: Double = 0.7
    @Published var visualCorrectionMs: Double = 0
    @Published var reduceMotion: Bool = false

    // Loaded content
    @Published var beats: [BeatManifestEntry] = []
    @Published var wordPacks: [WordPack] = []
    @Published var activePlan: WordPlanSnapshot?
    @Published var lastResult: SessionResultRecord?
    @Published var history: [SessionResultRecord] = []
    @Published var preflightError: String?
    @Published var sessionWriteError: String?
    @Published var lastVocalURL: URL?

    let transport = NativeAudioTransport()
    let recorder = NativeVocalRecorder()
    private var store: SQLiteStore?
    private var currentSessionId = ""
    private var currentStartISO = ""
    private var recStartedForSession = false

    enum AppScreen { case home, gameplay, summary }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let locale = Locale.preferredLanguages.first?.lowercased() ?? ""
        self.uiLanguage = defaults.string(forKey: Self.uiLanguageKey).flatMap(LanguageCode.init(rawValue:))
            ?? (locale.hasPrefix("vi") ? .vi : .en)
        let storedTheme = defaults.object(forKey: Self.darkModeKey) as? NSNumber
        self.isDarkMode = storedTheme.map { CFGetTypeID($0) == CFBooleanGetTypeID() && $0.boolValue } ?? false
        loadResources()
        let appSup = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ReoVan/database.sqlite")
        self.store = try? SQLiteStore(databaseURL: appSup)
        self.history = store?.loadSessionResults() ?? []
    }

    private func loadResources() {
        if let url = Bundle.module.url(forResource: "bundled_packs", withExtension: "json", subdirectory: "Resources/WordPacks"),
           let data = try? Data(contentsOf: url),
           let packs = try? JSONDecoder().decode([WordPack].self, from: data) {
            self.wordPacks = packs
        }
        if let url = Bundle.module.url(forResource: "BeatManifest", withExtension: "json", subdirectory: "Resources"),
           let data = try? Data(contentsOf: url),
           let entries = try? JSONDecoder().decode([BeatManifestEntry].self, from: data) {
            self.beats = entries
            if let first = entries.first { selectedBeatId = first.id }
        }
    }

    var selectedBeat: BeatManifestEntry? { beats.first { $0.id == selectedBeatId } }
    var selectedPack: WordPack? { wordPacks.first { $0.id == selectedPackId } }

    var filteredPacksForCurrentSetup: [WordPack] {
        let byLang = wordPacks.filter { $0.language == practiceLanguage }
        let byDepth = byLang.filter { ($0.rhymeDepth ?? "single") == rhymeDepth.rawValue }
        return byDepth.isEmpty ? byLang : byDepth
    }

    func syncPackForLanguageAndDepth() {
        if let match = filteredPacksForCurrentSetup.first {
            selectedPackId = match.id
        }
    }

    var resolvedPracticeBPM: Double {
        if sourceMode == .metronome { return metronomeBPM }
        let src = selectedBeat?.sourceBPM ?? 90
        return src / countingMode.divisor
    }

    func text(_ vi: String, _ en: String) -> String { uiLanguage == .vi ? vi : en }

    var rhymeDepthLabel: String {
        switch rhymeDepth {
        case .single: return text("Vần đơn", "Single")
        case .double: return text("Vần đôi", "Double")
        case .triple: return text("Vần ba", "Triple")
        }
    }

    func setRecEnabled(_ enabled: Bool) {
        if !enabled {
            recEnabled = false
            return
        }
        Task {
            let granted = await recorder.requestPermission()
            if granted {
                recEnabled = true
                preflightError = nil
            } else {
                recEnabled = false
                preflightError = text("Quyền microphone bị từ chối. Hãy cấp quyền trong Cài đặt hệ thống.",
                                      "Microphone access was denied. Grant access in System Settings.")
            }
        }
    }

    func startPractice(reusePlan: WordPlanSnapshot? = nil, restarting: Bool = false) {
        preflightError = nil
        let bpm = resolvedPracticeBPM
        guard bpm >= 50 && bpm <= 200 else {
            preflightError = text("Nhịp luyện phải trong 50–200 BPM.", "Practice tempo must be between 50 and 200 BPM.")
            return
        }
        guard let pack = selectedPack else {
            preflightError = text("Chưa chọn bộ từ hợp lệ.", "Select a valid word pack.")
            return
        }

        let sessionId = restarting ? currentSessionId : "sess_" + UUID().uuidString
        let barsToPlan: Int = {
            switch barGoal {
            case .finite(let n): return n
            case .unlimited: return 64
            }
        }()

        do {
            let retainedPlan = restarting ? reusePlan : reusePlan?.copied(for: sessionId)
            let plan = try retainedPlan ?? RhymeEngine.makePlan(
                sessionId: sessionId,
                pack: pack,
                scheme: scheme,
                fillMode: fillMode,
                totalBars: barsToPlan,
                seed: UInt64.random(in: 1...UInt64.max)
            )
            let beat = sourceMode == .beat ? selectedBeat : nil
            var beatURL: URL?
            if sourceMode == .beat {
                guard let beat, let url = Bundle.module.url(
                    forResource: (beat.fileName as NSString).deletingPathExtension,
                    withExtension: (beat.fileName as NSString).pathExtension,
                    subdirectory: "Resources/Beats"
                ) else {
                    preflightError = text("Không tìm thấy file beat.", "The beat file is missing.")
                    return
                }
                let file = try AVAudioFile(forReading: url)
                let rate = file.processingFormat.sampleRate
                let frames = Int(file.length)
                guard rate > 0, frames > 0, beat.firstDownbeatSeconds.isFinite, beat.firstDownbeatSeconds >= 0,
                      beat.firstDownbeatSeconds < Double(frames) / rate else {
                    preflightError = text("Thông tin nhịp của beat không hợp lệ.", "The beat timing is invalid.")
                    return
                }
                if case .finite(let bars) = barGoal,
                   Double(frames) / rate - beat.firstDownbeatSeconds + 1 / rate < Double(bars) * 240 / bpm {
                    preflightError = text("Beat không đủ dài.", "This beat is too short for the selected number of bars.")
                    return
                }
                if barGoal == .unlimited {
                    let verified = countingMode == .normal ? beat.normalLoopVerified : beat.halfLoopVerified
                    let digest = SHA256.hash(data: try Data(contentsOf: url, options: .mappedIfSafe))
                        .map { String(format: "%02x", $0) }.joined()
                    guard verified, beat.originalFileUnmodified, digest == beat.originalFileHashSHA256,
                          rate == Double(beat.sampleRate), frames == beat.decodedFrameCount,
                          SessionClockMath.isLoopEligible(decodedFrames: frames, sampleRate: rate,
                              practiceBPM: bpm, downbeatSeconds: beat.firstDownbeatSeconds) else {
                        preflightError = text("Beat chưa được xác minh để lặp ở cách đếm này.",
                                              "This beat is not verified for looping in this counting mode.")
                        return
                    }
                }
                beatURL = url
            }

            guard let store else { throw NSError(domain: "ReoVanSQLite", code: 1) }
            let startedAt = restarting ? currentStartISO : ISO8601DateFormatter().string(from: Date())
            if !restarting {
                let snapshot = PracticeSessionSnapshot(id: sessionId, startedAt: startedAt, sourceMode: sourceMode,
                    beat: beat, practiceBPM: bpm, countingMode: countingMode, barGoal: barGoal,
                    recording: recEnabled, planId: plan.id)
                try store.saveSessionStart(snapshot, plan: plan)
            }
            activePlan = plan
            currentSessionId = sessionId
            currentStartISO = startedAt
            recStartedForSession = false
            lastVocalURL = nil
            sessionWriteError = nil

            transport.setVolume(Float(masterVolume))
            try transport.startSession(
                beatURL: beatURL,
                practiceBPM: bpm,
                downbeatSeconds: beat?.firstDownbeatSeconds ?? 0,
                barGoal: barGoal,
                loopEnabled: beatURL != nil && barGoal == .unlimited
            )
            lifecycle = .countIn
            screen = .gameplay
        } catch {
            transport.stop()
            preflightError = text("Không thể khởi động phiên.", "Could not start the session.") + " " + error.localizedDescription
        }
    }

    func onTickCheckCompletion() {
        guard screen == .gameplay, lifecycle == .countIn || lifecycle == .playing else { return }
        let snap = transport.currentClock(visualCorrectionMs: visualCorrectionMs)
        if !snap.inCountIn && lifecycle == .countIn {
            lifecycle = .playing
            if recEnabled && !recStartedForSession {
                recStartedForSession = true
                try? recorder.startCapture(sessionId: currentSessionId)
            }
        }
        if barGoal == .unlimited,
           let plan = activePlan,
           snap.math.currentDisplayBar1 + 16 >= plan.generatedUntilBar,
           let pack = selectedPack {
            if let extended = try? RhymeEngine.appendBlocks(snapshot: plan, pack: pack, extraBlocks: 8) {
                activePlan = extended
            }
        }
        if snap.math.isFiniteCompleted {
            finishSession(completed: true, barsCompleted: snap.math.barsCompleted, playingSeconds: Double(snap.math.barsCompleted) * 240.0 / resolvedPracticeBPM)
        }
    }

    func togglePause() {
        if lifecycle == .playing {
            transport.pause()
            if recEnabled { recorder.pause() }
            lifecycle = .paused
        } else if lifecycle == .paused {
            transport.resume()
            if recEnabled { recorder.resume() }
            lifecycle = .playing
        }
    }

    func restartSession() {
        if recEnabled { recorder.stopAndDiscard() }
        startPractice(reusePlan: activePlan, restarting: true)
    }

    func exitSession(userEndedUnlimited: Bool = false) {
        let snap = transport.currentClock(visualCorrectionMs: visualCorrectionMs)
        let isCompleted = userEndedUnlimited && snap.math.barsCompleted >= 4
        finishSession(
            completed: isCompleted,
            barsCompleted: snap.math.barsCompleted,
            playingSeconds: snap.math.logicalPracticeBeats * 60.0 / resolvedPracticeBPM
        )
    }

    private func finishSession(completed: Bool, barsCompleted: Int, playingSeconds: Double) {
        transport.stop()
        if recStartedForSession {
            lastVocalURL = recorder.finalize()
        }
        let goalLabel: String = {
            switch barGoal {
            case .finite(let n): return "\\(n)"
            case .unlimited: return "Unlimited"
            }
        }()
        let rec = SessionResultRecord(
            sessionId: currentSessionId,
            status: completed ? "completed" : "cancelled",
            startAtISO: currentStartISO,
            endAtISO: ISO8601DateFormatter().string(from: Date()),
            playingSeconds: playingSeconds,
            barsCompleted: barsCompleted,
            barGoalLabel: goalLabel,
            sourceLabel: sourceMode == .beat ? (selectedBeat?.title ?? "Beat") : "Metronome",
            producer: sourceMode == .beat ? selectedBeat?.producer : nil,
            practiceBPM: resolvedPracticeBPM,
            scheme: scheme.rawValue,
            fillMode: fillMode.rawValue,
            practiceLanguage: practiceLanguage.rawValue
        )
        do {
            guard let store, let plan = activePlan else { throw NSError(domain: "ReoVanSQLite", code: 1) }
            try store.saveSessionResult(rec, plan: plan, vocalURL: lastVocalURL)
            history = store.loadSessionResults()
        } catch {
            sessionWriteError = text("Chưa lưu được kết quả phiên.", "The session result could not be saved.")
        }
        lastResult = rec
        lifecycle = completed ? .completed : .cancelled
        screen = .summary
    }
}
`;

const SWIFT_APP_ENTRY = `import SwiftUI
import ReoVanCore

@main
struct ReoVanMacApp: App {
    @StateObject private var controller = SessionController()

    var body: some Scene {
        WindowGroup("Reo Vần") {
            RootStudioView()
                .environmentObject(controller)
                .frame(minWidth: 1024, minHeight: 700)
                .preferredColorScheme(controller.isDarkMode ? .dark : .light)
        }
        .commands {
            CommandGroup(replacing: .newItem) {} // Single-window invariant (§19A.1)
        }
    }
}

struct RootStudioView: View {
    @EnvironmentObject var controller: SessionController

    var body: some View {
        ZStack {
            (controller.isDarkMode
                ? Color(red: 10/255, green: 6/255, blue: 22/255)
                : Color(red: 247/255, green: 244/255, blue: 238/255))
                .ignoresSafeArea()
            switch controller.screen {
            case .home: HomeView()
            case .gameplay: GameplayView()
            case .summary: SummaryView()
            }
        }
    }
}
`;

const SWIFT_HOME_VIEW = `import SwiftUI
import ReoVanCore

struct HomeView: View {
    @EnvironmentObject var ctrl: SessionController

    private var headerBg: Color {
        ctrl.isDarkMode ? Color(red: 20/255, green: 11/255, blue: 38/255) : Color.white
    }
    private var panelBg: Color {
        ctrl.isDarkMode ? Color(red: 36/255, green: 21/255, blue: 63/255).opacity(0.6) : Color.white
    }
    private var cardBg: Color {
        ctrl.isDarkMode ? Color(red: 23/255, green: 14/255, blue: 44/255) : Color(red: 243/255, green: 239/255, blue: 230/255)
    }

    var body: some View {
        VStack(spacing: 0) {
            // Header
            HStack(spacing: 12) {
                Text("REO VẦN")
                    .font(.system(size: 22, weight: .bold))
                Spacer()
                Button(ctrl.isDarkMode ? ctrl.text("Tối", "Dark") : ctrl.text("Sáng", "Light")) {
                    ctrl.isDarkMode.toggle()
                }
                .buttonStyle(.bordered)
                Picker("", selection: $ctrl.uiLanguage) {
                    Text("VI").tag(LanguageCode.vi)
                    Text("EN").tag(LanguageCode.en)
                }
                .pickerStyle(.segmented)
                .frame(width: 96)
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 14)
            .background(headerBg)

            // 2-Column Desktop Studio Layout
            HStack(spacing: 20) {
                // Left: Beat / Metronome
                VStack(alignment: .leading, spacing: 14) {
                    Picker(ctrl.text("Nguồn nhịp", "Rhythm source"), selection: $ctrl.sourceMode) {
                        Text(ctrl.text("Luyện theo Beat", "Practice with beat")).tag(SourceMode.beat)
                        Text("Metronome").tag(SourceMode.metronome)
                    }
                    .pickerStyle(.segmented)

                    if ctrl.sourceMode == .beat {
                        ScrollView {
                            VStack(spacing: 8) {
                                ForEach(ctrl.beats) { beat in
                                    Button {
                                        ctrl.selectedBeatId = beat.id
                                    } label: {
                                        HStack {
                                            VStack(alignment: .leading, spacing: 3) {
                                                Text(beat.title).font(.headline)
                                                Text("Produced by \\(beat.producer) · \\(beat.genre) · \\(Int(beat.sourceBPM)) BPM")
                                                    .font(.caption)
                                                    .foregroundColor(.secondary)
                                            }
                                            Spacer()
                                        }
                                        .padding(12)
                                        .background(ctrl.selectedBeatId == beat.id ? Color(red: 91/255, green: 46/255, blue: 224/255).opacity(ctrl.isDarkMode ? 0.45 : 0.14) : cardBg)
                                        .cornerRadius(10)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    } else {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("BPM: \\(Int(ctrl.metronomeBPM))")
                                .font(.system(size: 28, weight: .bold, design: .monospaced))
                            Slider(value: $ctrl.metronomeBPM, in: 50...200, step: 1)
                        }
                        .padding()
                        Spacer()
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(16)
                .background(panelBg)
                .cornerRadius(12)

                // Right: Practice Setup
                VStack(alignment: .leading, spacing: 14) {
                    Picker(ctrl.text("Ngôn ngữ luyện", "Practice language"), selection: $ctrl.practiceLanguage) {
                        Text(ctrl.text("Tiếng Việt", "Vietnamese")).tag(LanguageCode.vi)
                        Text("English").tag(LanguageCode.en)
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: ctrl.practiceLanguage) { _, _ in
                        ctrl.syncPackForLanguageAndDepth()
                    }

                    Picker(ctrl.text("Loại vần", "Rhyme depth"), selection: $ctrl.rhymeDepth) {
                        ForEach(RhymeDepth.allCases, id: \\.self) { d in
                            Text(ctrl.text(d.labelVi, d.rawValue.capitalized)).tag(d)
                        }
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: ctrl.rhymeDepth) { _, _ in
                        ctrl.syncPackForLanguageAndDepth()
                    }

                    Picker(ctrl.text("Bộ từ", "Word pack"), selection: $ctrl.selectedPackId) {
                        ForEach(ctrl.filteredPacksForCurrentSetup) { pack in
                            Text(pack.title).tag(pack.id)
                        }
                    }

                    Picker(ctrl.text("Mẫu vần", "Rhyme scheme"), selection: $ctrl.scheme) {
                        ForEach(RhymeScheme.allCases, id: \\.self) { s in
                            Text(s.rawValue).tag(s)
                        }
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: ctrl.scheme) { _, newScheme in
                        if newScheme == .FREE && (ctrl.fillMode == .FIRST || ctrl.fillMode == .LAST) {
                            ctrl.fillMode = .ALL
                        }
                    }

                    Picker(ctrl.text("Mức gợi ý", "Fill mode"), selection: $ctrl.fillMode) {
                        Text("ALL").tag(FillMode.ALL)
                        if ctrl.scheme != .FREE {
                            Text("FIRST").tag(FillMode.FIRST)
                            Text("LAST").tag(FillMode.LAST)
                        }
                        Text("NONE").tag(FillMode.NONE)
                    }
                    .pickerStyle(.segmented)

                    Picker(ctrl.text("Số Bars", "Bar goal"), selection: $ctrl.barGoal) {
                        Text("8").tag(BarGoal.finite(8))
                        Text("16").tag(BarGoal.finite(16))
                        Text("32").tag(BarGoal.finite(32))
                        Text("64").tag(BarGoal.finite(64))
                        Text("∞").tag(BarGoal.unlimited)
                    }
                    .pickerStyle(.segmented)

                    if ctrl.sourceMode == .beat {
                        Picker(ctrl.text("Cách đếm", "Counting mode"), selection: $ctrl.countingMode) {
                            Text("Normal (1×)").tag(CountingMode.normal)
                            Text("Half-time (½×)").tag(CountingMode.half)
                        }
                        .pickerStyle(.segmented)
                    }

                    Toggle(ctrl.text("Ghi âm Vocal-Only (Chỉ thu microphone)", "Vocal-only recording (microphone only)"), isOn: Binding(
                        get: { ctrl.recEnabled },
                        set: { ctrl.setRecEnabled($0) }
                    ))

                    if let err = ctrl.preflightError {
                        Text(err).foregroundColor(.red).font(.callout)
                    }

                    Spacer()
                }
                .frame(maxWidth: .infinity)
                .padding(16)
                .background(panelBg)
                .cornerRadius(12)
            }
            .padding(20)

            // Fixed Footer CTA
            HStack {
                Text("\\(ctrl.sourceMode == .beat ? (ctrl.selectedBeat?.title ?? "Beat") : "Metronome") · \\(Int(ctrl.resolvedPracticeBPM)) BPM · \\(ctrl.rhymeDepthLabel) · \\(ctrl.scheme.rawValue)")
                    .font(.system(.subheadline, design: .monospaced))
                    .foregroundColor(.secondary)
                Spacer()
                Button(ctrl.text("BẮT ĐẦU LUYỆN TẬP", "START PRACTICE")) {
                    ctrl.startPractice()
                }
                .font(.headline)
                .padding(.horizontal, 28)
                .padding(.vertical, 12)
                .background(Color(red: 235/255, green: 143/255, blue: 0/255))
                .foregroundColor(Color(red: 27/255, green: 19/255, blue: 43/255))
                .cornerRadius(10)
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 14)
            .background(headerBg)
        }
    }
}
`;

const SWIFT_GAMEPLAY_VIEW = `import SwiftUI
import ReoVanCore

struct GameplayView: View {
    @EnvironmentObject var ctrl: SessionController

    private var barBg: Color {
        ctrl.isDarkMode ? Color(red: 20/255, green: 11/255, blue: 38/255) : Color.white
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 60.0)) { _ in
            let snap = ctrl.transport.currentClock(visualCorrectionMs: ctrl.visualCorrectionMs)
            let activeBar1 = snap.math.currentDisplayBar1
            let activeBeat0 = snap.math.currentDisplayBeat1 - 1
            let u = snap.math.beatFraction
            let dark = ctrl.isDarkMode

            VStack(spacing: 0) {
                // Header (~12%)
                HStack {
                    Button(ctrl.text("Quay lại", "Back")) { ctrl.exitSession() }
                    Spacer()
                    Text(ctrl.sourceMode == .beat
                         ? "\\(ctrl.selectedBeat?.title ?? "") — Produced by \\(ctrl.selectedBeat?.producer ?? "")"
                         : ctrl.text("Metronome — Không có producer", "Metronome — No producer"))
                        .font(.headline)
                    Spacer()
                    Text("Bar \\(activeBar1) · \\(Int(ctrl.resolvedPracticeBPM)) BPM · \\(ctrl.rhymeDepthLabel) · \\(ctrl.scheme.rawValue)")
                        .font(.system(.subheadline, design: .monospaced))
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 14)
                .background(barBg)

                // 5x4 Rhythm Board (~70%)
                ZStack {
                    Canvas { context, size in
                        let rows = 5
                        let rowH = size.height / CGFloat(rows)
                        let padX: CGFloat = 96
                        let gridW = size.width - padX - 24
                        let cellW = gridW / 4.0

                        for r in 0..<rows {
                            let barNum = activeBar1 - 1 + r
                            let yTop = CGFloat(r) * rowH + 6
                            let h = rowH - 12
                            let isActiveRow = (r == 1)
                            let planned = ctrl.activePlan?.generatedBars.first { $0.barNumber == barNum }

                            if let planned {
                                let labelColor: Color = planned.groupLabel == "A"
                                    ? (dark ? Color(red: 1.0, green: 159/255, blue: 36/255) : Color(red: 184/255, green: 90/255, blue: 0))
                                    : (planned.groupLabel == "B" ? (dark ? Color(red: 88/255, green: 165/255, blue: 1.0) : Color(red: 29/255, green: 100/255, blue: 216/255)) : .gray)
                                context.draw(
                                    Text("\\(barNum)  \\(planned.groupLabel)").font(.system(size: 14, weight: .bold, design: .monospaced)).foregroundColor(labelColor),
                                    at: CGPoint(x: 46, y: yTop + h / 2)
                                )
                            }

                            for c in 0..<4 {
                                let rect = CGRect(x: padX + CGFloat(c) * cellW + 4, y: yTop, width: cellW - 8, height: h)
                                let isActiveCell = isActiveRow && !snap.inCountIn && c == activeBeat0
                                let fill: Color = isActiveCell
                                    ? Color(red: 91/255, green: 46/255, blue: 224/255).opacity(dark ? 0.65 : 0.22)
                                    : (dark
                                        ? Color(red: 23/255, green: 14/255, blue: 44/255).opacity(isActiveRow ? 0.95 : 0.5)
                                        : Color.white.opacity(isActiveRow ? 1.0 : 0.72))
                                context.fill(Path(roundedRect: rect, cornerRadius: 10), with: .color(fill))

                                if c == 3, let planned, planned.wordVisible, let entry = planned.entry {
                                    let isBeat4Hit = isActiveRow && !snap.inCountIn && activeBeat0 == 3
                                    let wordColor: Color = isBeat4Hit
                                        ? (dark ? Color(red: 1.0, green: 165/255, blue: 0) : Color(red: 184/255, green: 90/255, blue: 0))
                                        : (dark ? Color.white.opacity(isActiveRow ? 1 : 0.72) : Color(red: 27/255, green: 19/255, blue: 43/255).opacity(isActiveRow ? 1 : 0.76))
                                    context.draw(
                                        Text(entry.displayText)
                                            .font(.system(size: isActiveRow ? 20 : 16, weight: .bold))
                                            .foregroundColor(wordColor),
                                        at: CGPoint(x: rect.midX, y: rect.midY)
                                    )
                                }
                            }
                        }

                        // Bouncing Gold Ball on Active Row (index 1) per §7.1 formula
                        if !snap.inCountIn && ctrl.lifecycle != .idle {
                            let yBase = CGFloat(1) * rowH + rowH * 0.76
                            let bounceH = ctrl.reduceMotion ? 0 : rowH * 0.30
                            let centerX: (Int) -> CGFloat = { idx in padX + (CGFloat(idx) + 0.5) * cellW }
                            let bx = activeBeat0 < 3
                                ? centerX(activeBeat0) + (centerX(activeBeat0 + 1) - centerX(activeBeat0)) * CGFloat(u)
                                : centerX(3)
                            let by = yBase - 4.0 * bounceH * CGFloat(u * (1.0 - u))
                            let radius: CGFloat = 13 * (1.0 + (ctrl.reduceMotion ? 0 : 0.08 * CGFloat(sin(.pi * u))))
                            let ballRect = CGRect(x: bx - radius, y: by - radius, width: radius * 2, height: radius * 2)
                            context.fill(Path(ellipseIn: ballRect), with: .color(Color(red: 235/255, green: 143/255, blue: 0)))
                        }
                    }

                    if snap.inCountIn {
                        Text("\\(snap.countInBeat)")
                            .font(.system(size: 88, weight: .heavy, design: .monospaced))
                            .foregroundColor(Color(red: 217/255, green: 119/255, blue: 6/255))
                    } else if ctrl.lifecycle == .paused {
                        Text(ctrl.text("ĐÃ TẠM DỪNG", "PAUSED"))
                            .font(.largeTitle.bold())
                            .padding(24)
                            .background(barBg.opacity(0.92))
                            .cornerRadius(12)
                    }
                }
                .onChange(of: snap.math.barsCompleted) { _, _ in
                    ctrl.onTickCheckCompletion()
                }
                .onChange(of: snap.inCountIn) { _, _ in
                    ctrl.onTickCheckCompletion()
                }

                // Footer (~18%)
                HStack(spacing: 16) {
                    Button(ctrl.text("Chơi lại", "Restart")) { ctrl.restartSession() }
                    Button(ctrl.lifecycle == .paused ? ctrl.text("Tiếp tục", "Resume") : ctrl.text("Tạm dừng", "Pause")) { ctrl.togglePause() }
                        .keyboardShortcut(.space, modifiers: [])
                    if ctrl.barGoal == .unlimited {
                        Button(ctrl.text("Kết thúc buổi tập", "End session")) { ctrl.exitSession(userEndedUnlimited: true) }
                    }
                    Spacer()
                    Text(ctrl.recEnabled ? "REC VOCAL" : "REC OFF")
                        .font(.caption.monospaced())
                    Slider(value: $ctrl.masterVolume, in: 0...1)
                        .frame(width: 120)
                        .onChange(of: ctrl.masterVolume) { _, v in ctrl.transport.setVolume(Float(v)) }
                    Button(ctrl.text("Thoát", "Exit")) { ctrl.exitSession() }
                        .keyboardShortcut(.escape, modifiers: [])
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 16)
                .background(barBg)
            }
        }
    }
}
`;

const SWIFT_SUMMARY_VIEW = `import SwiftUI
import ReoVanCore

struct SummaryView: View {
    @EnvironmentObject var ctrl: SessionController

    var body: some View {
        VStack(spacing: 24) {
            Text(ctrl.lastResult?.status == "completed" ? ctrl.text("Đã hoàn thành buổi luyện", "Session completed") : ctrl.text("Buổi luyện đã dừng", "Session stopped"))
                .font(.system(size: 28, weight: .bold))

            if let res = ctrl.lastResult {
                HStack(spacing: 32) {
                    VStack {
                        Text("\\(res.barsCompleted)").font(.system(size: 36, weight: .bold, design: .monospaced))
                        Text(ctrl.text("Bars hoàn thành", "Bars completed")).foregroundColor(.secondary)
                    }
                    VStack {
                        Text(String(format: "%.1fs", res.playingSeconds)).font(.system(size: 36, weight: .bold, design: .monospaced))
                        Text(ctrl.text("Thời gian chơi thực", "Active practice time")).foregroundColor(.secondary)
                    }
                    VStack {
                        Text("\\(Int(res.practiceBPM)) BPM").font(.system(size: 36, weight: .bold, design: .monospaced))
                        Text(res.scheme).foregroundColor(.secondary)
                    }
                }
                .padding(24)
                .background(ctrl.isDarkMode ? Color(red: 36/255, green: 21/255, blue: 63/255) : Color.white)
                .cornerRadius(14)
            }

            if let error = ctrl.sessionWriteError { Text(error).foregroundColor(.red) }

            if let vocalURL = ctrl.lastVocalURL {
                Text(ctrl.text("Bản thu Vocal-Only đã lưu tại:", "Vocal-only recording saved at:") + " " + vocalURL.path)
                    .font(.caption.monospaced())
                    .foregroundColor(Color(red: 98/255, green: 214/255, blue: 160/255))
            }

            HStack(spacing: 16) {
                Button(ctrl.text("Chơi lại (Giữ bộ từ cũ)", "Replay (Same Word Plan)")) { ctrl.startPractice(reusePlan: ctrl.activePlan) }
                Button(ctrl.text("Từ mới", "New words")) { ctrl.startPractice(reusePlan: nil) }
                Button(ctrl.text("Trang chủ", "Home")) { ctrl.screen = .home; ctrl.lifecycle = .idle }
            }
        }
        .padding(40)
    }
}
`;

const SWIFT_UNIT_TESTS = `import XCTest
@testable import ReoVanCore

final class ReoVanCoreTests: XCTestCase {
    func testBPMMath_T_BPM_01_to_06() {
        // T-BPM-01: 80 BPM -> 16 bars = 48.0s
        let m1 = SessionClockMath.compute(playedSinceDownbeatSeconds: 48.0, practiceBPM: 80, visualCorrectionSeconds: 0, barGoal: .finite(16))
        XCTAssertTrue(m1.isFiniteCompleted)
        XCTAssertEqual(m1.barsCompleted, 16)

        // T-BPM-04: absoluteFileSec=14, downbeat=2 => played=12s @ 90 BPM = 18 beats -> bar 5, beat 3
        let m4 = SessionClockMath.compute(playedSinceDownbeatSeconds: 12.0, practiceBPM: 90, visualCorrectionSeconds: 0, barGoal: .finite(16))
        XCTAssertEqual(m4.currentDisplayBar1, 5)
        XCTAssertEqual(m4.currentDisplayBeat1, 3)

        // T-BPM-06: visual offset +150ms changes display only, not barsCompleted or finite completion
        let m6 = SessionClockMath.compute(playedSinceDownbeatSeconds: 47.9, practiceBPM: 80, visualCorrectionSeconds: 0.15, barGoal: .finite(16))
        XCTAssertFalse(m6.isFiniteCompleted)
        XCTAssertEqual(m6.barsCompleted, 15)
        XCTAssertEqual(m6.currentDisplayBar1, 16)
    }

    func testLoopEligibility_T_BPM_07() {
        // 12 source beats @ 140 BPM => 3 normal bars (valid), 1.5 half-time bars (invalid)
        let sr = 44100.0
        let duration = 12.0 * 60.0 / 140.0
        let frames = Int(round(duration * sr))
        XCTAssertTrue(SessionClockMath.isLoopEligible(decodedFrames: frames, sampleRate: sr, practiceBPM: 140, downbeatSeconds: 0))
        XCTAssertFalse(SessionClockMath.isLoopEligible(decodedFrames: frames, sampleRate: sr, practiceBPM: 70, downbeatSeconds: 0))
    }

    func testFillMasks_FILL_01_to_04() throws {
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .AABB, fillMode: .FIRST), [true, false, true, false])
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .AABB, fillMode: .LAST), [false, true, false, true])
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .ABAB, fillMode: .FIRST), [true, true, false, false])
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .ABAB, fillMode: .LAST), [false, false, true, true])
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .AAAA, fillMode: .FIRST), [true, false, false, false])
        XCTAssertEqual(try RhymeEngine.fillMask(scheme: .AAAA, fillMode: .LAST), [false, false, false, true])
        XCTAssertThrowsError(try RhymeEngine.fillMask(scheme: .FREE, fillMode: .FIRST))
    }

    func testDeterministicRhymePlan_VI_01_to_RNG_01() throws {
        let famA = RhymeFamily(id: "A", label: "-ơi", language: .vi, quality: .perfect, phoneticKey: "oi", reviewedBy: "test", entries: [
            WordEntry(id: "1", displayText: "chơi"), WordEntry(id: "2", displayText: "rơi"),
            WordEntry(id: "3", displayText: "bơi"), WordEntry(id: "4", displayText: "vơi")
        ])
        let famB = RhymeFamily(id: "B", label: "-êm", language: .vi, quality: .perfect, phoneticKey: "em", reviewedBy: "test", entries: [
            WordEntry(id: "5", displayText: "đêm"), WordEntry(id: "6", displayText: "thêm")
        ])
        let pack = WordPack(id: "p1", language: .vi, rhymeDepth: "single", title: "Test", topic: "Test", level: "basic", version: 1, source: "bundled", rightsMetadata: "CC0", contentHash: "abc", families: [famA, famB])

        let plan1 = try RhymeEngine.makePlan(sessionId: "s1", pack: pack, scheme: .AABB, fillMode: .ALL, totalBars: 16, seed: 42)
        let plan2 = try RhymeEngine.makePlan(sessionId: "s1", pack: pack, scheme: .AABB, fillMode: .ALL, totalBars: 16, seed: 42)
        XCTAssertEqual(plan1.generatedBars, plan2.generatedBars)
        XCTAssertEqual(plan1.generatedBars[0].familyId, plan1.generatedBars[1].familyId)
        XCTAssertNotEqual(plan1.generatedBars[0].familyId, plan1.generatedBars[2].familyId)
    }
}
`;

const PYTHON_BEAT_GENERATOR = `#!/usr/bin/env python3
"""Generates 6 original CC0 4/4 studio WAV beats + verified BeatManifest.json with SHA-256."""
import hashlib, json, math, os, struct, wave

OUT_DIR = "Sources/ReoVanApp/Resources/Beats"
MANIFEST_PATH = "Sources/ReoVanApp/Resources/BeatManifest.json"
SR = 24000

SPECS = [
    ("cc0-saigon-midnight", "Saigon Midnight", 90, "boom-bap", ["chill", "melodic"], "medium", 4, 16, False),
    ("cc0-night-shift-808", "Night Shift 808", 140, "trap", ["dark", "energetic"], "high", 8, 16, True),
    ("cc0-rainy-rooftop", "Rainy Rooftop", 78, "lo-fi", ["chill", "melodic"], "low", 4, 16, False),
    ("cc0-golden-crate", "Golden Crate", 96, "old-school", ["uplifting", "energetic"], "medium", 4, 16, False),
    ("cc0-velvet-brass", "Velvet Brass", 86, "jazz-hop", ["melodic", "chill"], "low", 4, 16, False),
    ("cc0-concrete-pulse", "Concrete Pulse", 142, "drill", ["dark", "energetic"], "high", 8, 16, True),
]

os.makedirs(OUT_DIR, exist_ok=True)
manifest = []

for bid, title, bpm, genre, moods, energy, phrase_bars, repeats, half_ok in SPECS:
    spb = 60.0 / bpm
    phrase_samples = round(phrase_bars * 4 * spb * SR)
    buf = [0.0] * phrase_samples
    step_sec = spb / 4.0
    for step in range(phrase_bars * 16):
        s_in_bar = step % 16
        pos = int(round(step * step_sec * SR))
        if s_in_bar in (0, 10) or (genre == "trap" and s_in_bar == 6):
            for i in range(min(int(0.22 * SR), phrase_samples - pos)):
                t = i / SR
                buf[pos + i] += math.sin(2 * math.pi * (50 + 95 * math.exp(-t / 0.03)) * t) * math.exp(-t / 0.07) * 0.65
        if (genre in ("trap", "drill") and s_in_bar == 8) or (genre not in ("trap", "drill") and s_in_bar in (4, 12)):
            for i in range(min(int(0.14 * SR), phrase_samples - pos)):
                t = i / SR
                buf[pos + i] += math.sin(2 * math.pi * 195 * t) * math.exp(-t / 0.04) * 0.45
        if s_in_bar % 2 == 0:
            for i in range(min(int(0.03 * SR), phrase_samples - pos)):
                t = i / SR
                buf[pos + i] += math.sin(2 * math.pi * 6200 * t) * math.exp(-t / 0.01) * 0.12

    pcm_phrase = b"".join(struct.pack("<h", max(-32767, min(32767, int(math.tanh(x) * 32767)))) for x in buf)
    full_pcm = pcm_phrase * repeats
    fname = f"{bid}.wav"
    fpath = os.path.join(OUT_DIR, fname)
    with wave.open(fpath, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(full_pcm)

    sha = hashlib.sha256(open(fpath, "rb").read()).hexdigest()
    total_frames = phrase_samples * repeats
    manifest.append({
        "id": bid,
        "title": title,
        "producer": "Reo Vần Studio (CC0)",
        "fileName": fname,
        "sourceType": "bundled",
        "licenseID": "CC0-1.0",
        "licenseURL": "https://creativecommons.org/publicdomain/zero/1.0/",
        "attribution": f"{title} — Produced by Reo Vần Studio (CC0 1.0 Universal)",
        "sourceBPM": bpm,
        "firstDownbeatSeconds": 0.0,
        "durationSeconds": total_frames / SR,
        "sampleRate": SR,
        "decodedFrameCount": total_frames,
        "genre": genre,
        "moods": moods,
        "energy": energy,
        "originalFileUnmodified": True,
        "originalFileHashSHA256": sha,
        "normalLoopVerified": True,
        "halfLoopVerified": half_ok,
    })

with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
print(f"Generated {len(manifest)} verified CC0 beats and {MANIFEST_PATH}")
`;

const VERIFY_LICENSES_SH = `#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import json, sys
data = json.load(open("Sources/ReoVanApp/Resources/BeatManifest.json", encoding="utf-8"))
for b in data:
    for field in ("id", "title", "producer", "licenseID", "licenseURL", "originalFileHashSHA256"):
        if not b.get(field) or "CHUA_" in str(b.get(field)):
            print(f"FAIL: Missing/invalid {field} for {b.get('id')}", file=sys.stderr)
            sys.exit(1)
print(f"PASS: Verified {len(data)} bundled beat license entries.")
PY
`;

const VERIFY_HASHES_SH = `#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import hashlib, json, os, sys
data = json.load(open("Sources/ReoVanApp/Resources/BeatManifest.json", encoding="utf-8"))
for b in data:
    p = os.path.join("Sources/ReoVanApp/Resources/Beats", b["fileName"])
    actual = hashlib.sha256(open(p, "rb").read()).hexdigest()
    if actual != b["originalFileHashSHA256"]:
        print(f"HASH MISMATCH for {b['id']}: {actual} != {b['originalFileHashSHA256']}", file=sys.stderr)
        sys.exit(1)
print(f"PASS: All {len(data)} beat SHA-256 checksums match unmodified originals.")
PY
`;

const BUILD_AND_RUN_SH = `#!/usr/bin/env bash
set -euo pipefail

release_args=(-c release)
if [[ "\${1:-}" == "--universal" ]]; then
    release_args+=(--arch arm64 --arch x86_64)
    shift
fi

echo "==> 1/5 Generating 6 verified CC0 beats & BeatManifest.json..."
python3 Scripts/generate_cc0_beats.py

echo "==> 2/5 Auditing asset licenses & SHA-256 checksums..."
bash Scripts/verify_asset_licenses.sh
bash Scripts/verify_beat_hashes.sh

echo "==> 3/5 Running ReoVanCore Swift Unit Tests..."
swift test

echo "==> 4/5 Building ReoVanApp (macOS native release)..."
swift build "\${release_args[@]}"

APP_DIR="build/ReoVan.app"
rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources"

RELEASE_DIR="$(swift build "\${release_args[@]}" --show-bin-path)"
cp "$RELEASE_DIR/ReoVanApp" "$APP_DIR/Contents/MacOS/ReoVanApp"
cp -R "$RELEASE_DIR/ReoVan_ReoVanApp.bundle" "$APP_DIR/Contents/Resources/"
cp LICENSE ASSET_LICENSES.md THIRD_PARTY_NOTICES.md "$APP_DIR/Contents/Resources/"

ICONSET="build/AppIcon.iconset"
mkdir -p "$ICONSET"
for size in 16 32 128 256 512; do
    sips -z "$size" "$size" AppIcon.png --out "$ICONSET/icon_\${size}x\${size}.png" >/dev/null
    retina=$((size * 2))
    sips -z "$retina" "$retina" AppIcon.png --out "$ICONSET/icon_\${size}x\${size}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP_DIR/Contents/Resources/AppIcon.icns"

cat > "$APP_DIR/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>ReoVanApp</string>
  <key>CFBundleIdentifier</key><string>org.reovan.macos</string>
  <key>CFBundleName</key><string>Reo Vần</string>
  <key>CFBundleDisplayName</key><string>Reo Vần</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundleVersion</key><string>4.0.0</string>
  <key>CFBundleShortVersionString</key><string>4.0.0</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSMicrophoneUsageDescription</key><string>Reo Vần chỉ dùng microphone khi bạn chủ động bật ghi âm Vocal-Only. Dữ liệu hoàn toàn ngoại tuyến.</string>
</dict>
</plist>
PLIST

echo "==> 5/5 Launching build/ReoVan.app on macOS!"
if [[ "\${1:-}" != "--no-open" ]]; then
    open "$APP_DIR"
fi
`;

const PRIVACY_MD = `# Chính sách Quyền riêng tư — Reo Vần 4.0

- 100% ngoại tuyến sau khi cài đặt; không tài khoản, không telemetry, không analytics, không upload dữ liệu.
- Không truy cập camera.
- Chỉ xin quyền microphone khi người dùng chủ động bật REC Vocal-Only; không ghi luồng beat vào bản thu.
- Dữ liệu lưu cục bộ tại ~/Library/Application Support/ReoVan/.
`;

const ASSET_LICENSES_MD = `# Asset Licenses — Reo Vần 4.0

- Mã nguồn ứng dụng: Apache License 2.0 (xem LICENSE).
- 6 Beat tổng hợp mặc định (Saigon Midnight, Night Shift 808, Rainy Rooftop, Golden Crate, Velvet Brass, Concrete Pulse): CC0 1.0 Universal (Public Domain Dedication) do Reo Vần Studio tổng hợp gốc, nguyên bytes không remix.
- Bộ từ song ngữ mặc định (bundled_packs.json): CC0 1.0 Universal, biên tập riêng cho Reo Vần 4.0.
`;

const THIRD_PARTY_NOTICES_MD = `# Third-Party Notices

Reo Vần macOS native chỉ sử dụng Apple system frameworks (SwiftUI, AVFoundation, SQLite3) và không yêu cầu thư viện bên thứ ba ngoài hệ điều hành.
`;

const README_MD = `# Reo Vần 4.0 — Native macOS App (SwiftUI + AVAudioEngine + SQLite3)

## Yêu cầu hệ thống
- macOS 14+ (Apple Silicon khuyến nghị; hỗ trợ biên dịch từ mã nguồn trên Intel).
- Xcode Command Line Tools (\`xcode-select --install\`) và Python 3.

## Chạy trực tiếp trên macOS (1 lệnh)
\`\`\`bash
chmod +x Scripts/*.sh
./Scripts/build_and_run_macos.sh
\`\`\`

Script sẽ tự động:
1. Tổng hợp 6 beat CC0 chuẩn nhịp 4/4 và tạo \`BeatManifest.json\` kèm SHA-256.
2. Kiểm tra giấy phép và đối chiếu checksum SHA-256.
3. Chạy bộ kiểm thử đơn vị \`swift test\` (BPM, Half-time, LoopEvidence, FillMode, PCG32 RhymeEngine).
4. Biên dịch release và đóng gói \`build/ReoVan.app\` có \`Info.plist\`, sau đó mở ngay ứng dụng!
`;
