import {
  AudioLines,
  ArrowRight,
  Mic,
  Video,
  Timer,
  ArrowUpRight,
  Check,
  Sun,
  Moon,
  Monitor,
  ScanFace,
  SlidersHorizontal,
} from "lucide-react";
import type { Launch, Options } from "./jam/types";
import type { Preferences } from "@/lib/preferences";

export function Welcome({ start }: { start: (x: Launch) => void }) {
  return (
    <div className="stack">
      <section className="welcome">
        <svg
          viewBox="0 0 540 250"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="ribbons"
        >
          {Array.from({ length: 42 }, (_, i) => (
            <path
              key={i}
              stroke={i < 24 ? "#7770f0" : "#14b8a6"}
              strokeWidth="1.2"
              strokeOpacity=".56"
              fill="none"
              d={`M0 140 Q90 ${130 + i} 151 128 C260 ${99 - i * 3.5} 264 ${34 + i * 6} 360 ${140 + i} S469 ${80 - i * 4} 580 ${42 + i * 3}`}
            />
          ))}
        </svg>
        <div>
          <span className="eyebrow">
            <AudioLines size={16} /> Your speaking studio
          </span>
          <h2>Make every minute count.</h2>
          <p>
            Record a short take, hear where your delivery shifts, and get one
            concrete thing to practice next.
          </p>
          <button className="primary" onClick={() => start({ kind: "video" })}>
            Start new analysis <ArrowRight />
          </button>
        </div>
      </section>
      <div>
        <h2>Choose your practice</h2>
        <p className="sub">
          Start with a recording or bring a file you already have.
        </p>
      </div>
      <div className="three">
        {(
          [
            {
              kind: "audio",
              icon: Mic,
              name: "Audio analysis",
              body: "Listen for pace, pauses, fillers and vocal variation.",
              tag: "Voice only",
            },
            {
              kind: "video",
              icon: Video,
              name: "Video analysis",
              body: "Review framing, head orientation and movement alongside speech.",
              tag: "Voice + camera",
            },
            {
              kind: "jam",
              icon: Timer,
              name: "Just a Minute",
              body: "Practice an opening, example and close against the clock.",
              tag: "Timed challenge",
            },
          ] as const
        ).map(({ kind, icon: Icon, name, body, tag }) => (
          <button
            key={kind}
            className={"panel option " + kind}
            onClick={() => start({ kind })}
          >
            <span className="row">
              <i>
                <Icon />
              </i>
              <ArrowUpRight />
            </span>
            <strong>{name}</strong>
            <p>{body}</p>
            <small>{tag}</small>
          </button>
        ))}
      </div>
      <section className="panel flexline">
        <div>
          <h3>Your progress starts here</h3>
          <p>
            Enable private history in Settings to track your practice. Trends
            appear after two comparable sessions.
          </p>
        </div>
        <button
          className="outline"
          onClick={() => start({ kind: "jam", seconds: 60 })}
        >
          Try a 60s session <Timer />
        </button>
      </section>
    </div>
  );
}

export function Controls({
  value,
  update,
  audio = false,
  hideReview = false,
}: {
  value: Options;
  update: (v: Options) => void;
  audio?: boolean;
  hideReview?: boolean;
}) {
  return (
    <div className="stack small">
      <div className="fields">
        <label>
          Processing mode
          <select
            value={value.mode}
            onChange={(e) =>
              update({ ...value, mode: e.target.value as Options["mode"] })
            }
          >
            <option value="fast">Fast · quick practice</option>
            <option value="balanced">Balanced · everyday</option>
            <option value="accuracy">Accuracy · detailed</option>
          </select>
        </label>
        <label>
          Speech language
          <select
            value={value.language}
            onChange={(e) => update({ ...value, language: e.target.value })}
          >
            {Object.entries({
              auto: "Auto detect",
              en: "English",
              hi: "Hindi",
              te: "Telugu",
              ta: "Tamil",
              fr: "French",
              es: "Spanish",
              de: "German",
            }).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!hideReview && (
        <label className="check">
          <input
            type="checkbox"
            checked={value.review}
            onChange={(e) => update({ ...value, review: e.target.checked })}
          />
          Include AI content review
        </label>
      )}
      {!audio && (
        <label className="check">
          <input
            type="checkbox"
            checked={value.calibrate}
            onChange={(e) => update({ ...value, calibrate: e.target.checked })}
          />
          Calibrate neutral pose from the first two seconds
        </label>
      )}
      <p>
        Hold a steady, forward pose when calibrating. Filler detection and pace
        targets are designed for English. Turn off AI review for a faster
        measurement-only report.
      </p>
    </div>
  );
}
export function Settings({
  prefs,
  set,
}: {
  prefs: Preferences;
  set: (v: Preferences) => void;
}) {
  return (
    <div className="stack">
      <section className="panel stack small">
        <h2>Appearance</h2>
        <div className="choices">
          {(
            [
              ["system", Monitor],
              ["light", Sun],
              ["dark", Moon],
            ] as const
          ).map(([name, Icon]) => (
            <button
              className="outline capitalize"
              key={name}
              aria-pressed={prefs.theme === name}
              onClick={() => set({ ...prefs, theme: name })}
            >
              <Icon />
              {name}
              {prefs.theme === name && <Check />}
            </button>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <h2 className="inline">
          <SlidersHorizontal /> Analysis defaults
        </h2>
        <Controls value={prefs} update={(v) => set({ ...prefs, ...v })} />
      </section>
      <section className="panel stack small">
        <h2 className="inline">
          <ScanFace /> Privacy
        </h2>
        <label className="check">
          <input
            type="checkbox"
            checked={prefs.history}
            onChange={(e) =>
              set({ ...prefs, history: e.target.checked, transcripts: false })
            }
          />
          Save session metrics and topics on this computer
        </label>
        {prefs.history && (
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.transcripts}
              onChange={(e) => set({ ...prefs, transcripts: e.target.checked })}
            />
            Also save transcripts and written coaching for future sessions
          </label>
        )}
        <p>
          Stored in local SQLite. Anyone using this browser profile can view
          saved reports. Clear sessions in History before clearing browser data.
          Turning storage off leaves existing records in place.
        </p>
        <p>
          Check your microphone and framing in the browser. Only submitting a
          recording sends it to your configured server. Raw media is removed
          after processing. Hosted AI can receive text and aggregate
          measurements. Set LOCAL_ONLY=true on your own backend to keep
          inference local.
        </p>
      </section>
    </div>
  );
}
