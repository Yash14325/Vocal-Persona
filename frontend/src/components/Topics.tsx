import { useState } from "react";
import { Shuffle, Star } from "lucide-react";
const subjects: Record<string, string[]> = {
  Technology: [
    "A device that saves me time",
    "Should schools restrict smartphones?",
    "Who pays for digital infrastructure?",
    "Designing technology that anyone can use",
  ],
  "Artificial intelligence": [
    "A useful task for an AI assistant",
    "When should a human review an AI decision?",
    "How should creators be credited in AI systems?",
    "The limits of automation",
  ],
  Education: [
    "A skill I learned outside school",
    "How would you redesign examinations?",
    "Should universities reward teaching and research equally?",
    "What makes learning stick",
  ],
  Environment: [
    "One way to save water",
    "Making public transport attractive",
    "Balancing growth with biodiversity",
    "The future of our neighbourhood",
  ],
  "Social issues": [
    "Helping a new neighbour",
    "How can cities reduce isolation?",
    "Who should moderate public online debate?",
    "Access to shared spaces",
  ],
  Business: [
    "A shop I would open",
    "What makes customers return?",
    "How should a company measure social impact?",
    "Trust in business",
  ],
  "General knowledge": [
    "A place I want to visit",
    "Why do cities grow near rivers?",
    "How do museums decide what to preserve?",
    "A discovery that changed everyday life",
  ],
  "Abstract topics": [
    "The colour of a sound",
    "Is silence a language?",
    "Can progress have a destination?",
    "The space between ideas",
  ],
  "Career and placement": [
    "A project I enjoyed",
    "What did I learn from a failed project?",
    "How would I negotiate competing deadlines?",
    "Building a team across disciplines",
  ],
};
const levels = ["Beginner", "Intermediate", "Advanced"];
export default function Topics({
  topic,
  set,
  recent,
}: {
  topic: string;
  set: (s: string) => void;
  recent: string[];
}) {
  const [category, choose] = useState("Technology");
  const [difficulty, level] = useState(0);
  const [favorites, save] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("vp.favorites") || "[]"),
  );
  const [seen, remember] = useState<string[]>([]);
  function generate() {
    const variants = [
      subjects[category][difficulty],
      ...subjects[category].map(
        (t) =>
          t +
          " — " +
          [
            "describe a personal example",
            "compare two approaches",
            "defend a position against an objection",
          ][difficulty],
      ),
    ];
    const eligible = variants.filter(
      (t) =>
        t !== topic &&
        !recent.slice(0, 4).includes(t) &&
        !seen.slice(0, 3).includes(t),
    );
    const pool = eligible.length
      ? eligible
      : variants
          .filter((t) => t !== topic)
          .sort(
            (a, b) =>
              (recent.includes(b) ? recent.indexOf(b) : Infinity) -
              (recent.includes(a) ? recent.indexOf(a) : Infinity),
          )
          .slice(0, 1);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    remember([picked, ...seen].slice(0, 4));
    set(picked);
  }
  function favorite() {
    const next = favorites.includes(topic)
      ? favorites.filter((t) => t !== topic)
      : [topic, ...favorites];
    save(next);
    localStorage.setItem("vp.favorites", JSON.stringify(next));
  }
  return (
    <>
      <div className="fields">
        <label>
          Category
          <select value={category} onChange={(e) => choose(e.target.value)}>
            {Object.keys(subjects).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Difficulty
          <select value={difficulty} onChange={(e) => level(+e.target.value)}>
            {levels.map((k, i) => (
              <option key={k} value={i}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="choices">
        <button className="outline" onClick={generate}>
          <Shuffle />
          {topic ? "Another topic" : "Random topic"}
        </button>
        <button
          className="textbtn"
          disabled={!topic.trim()}
          onClick={favorite}
          aria-pressed={favorites.includes(topic)}
        >
          <Star />
          {favorites.includes(topic) ? "Unfavorite" : "Favorite"}
        </button>
      </div>
      {(!!favorites.length || !!recent.length) && (
        <select
          aria-label="Reuse topic"
          value=""
          onChange={(e) => set(e.target.value)}
        >
          <option disabled value="">
            Use a saved topic
          </option>
          {[favorites, recent].map((items, i) => (
            <optgroup
              key={i}
              label={i ? "Recently attempted" : "Favorites on this device"}
            >
              {items.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </>
  );
}
