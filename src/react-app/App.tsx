import { useEffect, useState, useCallback } from "react";
import "./App.css";

interface TextPair {
  pair_id: string;
  text_a_id: string;
  text_a_excerpt: string;
  text_b_id: string;
  text_b_excerpt: string;
}

interface Rating {
  trial_index: number;
  choice: string;
}

function getUserFromURL(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("user");
}

function getModeFromURL(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("mode");
}

function App() {
  const [user, setUser] = useState<string | null>(getUserFromURL());
  const [mode, _] = useState<string | null>(getModeFromURL());
  const [data, setData] = useState<TextPair[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const [userInput, setUserInput] = useState("");

  // Load text pairs from public JSON based on user
  useEffect(() => {
    if (!user) return;
    const base = mode === "overlap" ? "overlap/overlap_" : "data2/";
    fetch(`${base}${user}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`No data file found for user "${user}"`);
        return r.json();
      })
      .then((d: TextPair[]) => setData(d))
      .catch((e) => console.error("Failed to load data:", e));
  }, [user]);

  // Init DB and load progress once user is set
  useEffect(() => {
    if (!user || data.length === 0) return;

    const loadProgress = async () => {
      setLoading(true);
      try {
        await fetch("/api/init");
        const res = await fetch(
          `/api/progress?user=${encodeURIComponent(user)}&mode=${encodeURIComponent(mode || "default")}`,
        );
        const json = (await res.json()) as { ratings: Rating[] };
        const done = new Set(json.ratings.map((r: Rating) => r.trial_index));
        setCompleted(done);

        // Find first incomplete trial
        let next = 0;
        while (next < data.length && done.has(next)) next++;
        if (next >= data.length) {
          setAllDone(true);
        } else {
          setCurrentIndex(next);
        }
      } catch (e) {
        console.error("Failed to load progress:", e);
      }
      setLoading(false);
    };

    loadProgress();
  }, [user, data]);

  const submitRating = useCallback(async () => {
    if (!user || choice === null || submitting) return;

    setSubmitting(true);
    try {
      await fetch("/api/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user,
          mode,
          trialIndex: currentIndex,
          pairId: data[currentIndex].pair_id,
          choice,
        }),
      });

      const newCompleted = new Set(completed);
      newCompleted.add(currentIndex);
      setCompleted(newCompleted);
      setChoice(null);

      // Find next incomplete trial
      let next = currentIndex + 1;
      while (next < data.length && newCompleted.has(next)) next++;
      if (next >= data.length) {
        // Check if all done
        if (newCompleted.size >= data.length) {
          setAllDone(true);
        } else {
          // Wrap around
          next = 0;
          while (next < data.length && newCompleted.has(next)) next++;
          setCurrentIndex(next);
        }
      } else {
        setCurrentIndex(next);
      }
    } catch (e) {
      console.error("Failed to submit:", e);
      alert("Failed to submit rating. Please try again.");
    }
    setSubmitting(false);
  }, [user, choice, currentIndex, completed, data, submitting]);

  // User identification screen
  if (!user) {
    return (
      <div className="user-screen">
        <h1>Text Readability Annotation</h1>
        <h2>Group 33</h2>
        <p>
          Please enter your user ID or use a URL with{" "}
          <code>?user=yourname</code>
        </p>
        <div className="user-input-group">
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="Enter your user ID"
            onKeyDown={(e) => {
              if (e.key === "Enter" && userInput.trim()) {
                const newUrl = `${window.location.pathname}?user=${encodeURIComponent(userInput.trim())}`;
                window.history.replaceState({}, "", newUrl);
                setUser(userInput.trim());
              }
            }}
          />
          <button
            onClick={() => {
              if (userInput.trim()) {
                const newUrl = `${window.location.pathname}?user=${encodeURIComponent(userInput.trim())}`;
                window.history.replaceState({}, "", newUrl);
                setUser(userInput.trim());
              }
            }}
          >
            Start
          </button>
        </div>
      </div>
    );
  }

  if (loading || data.length === 0) {
    return (
      <div className="loading">
        <p>Loading...</p>
      </div>
    );
  }

  if (allDone) {
    return (
      <div className="done-screen">
        <h1>All Done!</h1>
        <p>You have completed all {data.length} trials. Thank you!</p>
        <p>
          User: <strong>{user}</strong>
        </p>
      </div>
    );
  }

  if (paused) {
    return (
      <div className="pause-screen">
        <h1>Paused</h1>
        <p>
          Your progress has been saved ({completed.size}/{data.length}{" "}
          completed).
        </p>
        <p>
          You can close this window and return later with the same URL to
          continue.
        </p>
        <button className="btn-resume" onClick={() => setPaused(false)}>
          RESUME
        </button>
      </div>
    );
  }

  const current = data[currentIndex];

  return (
    <div className="app">
      <div className="instructions">
        (1) Read both texts. (2) Answer the question. (3) Click &quot;Rate Next
        Set.&quot;
      </div>

      <div className="texts-container">
        <div className="text-panel">
          <h2>Text A</h2>
          <div className="text-content">
            <p>{current.text_a_excerpt}</p>
          </div>
          <div className="text-source">
            <p>
              ID: {current.text_a_id} | Pair: {current.pair_id}
            </p>
          </div>
        </div>

        <div className="text-panel">
          <h2>Text B</h2>
          <div className="text-content">
            <p>{current.text_b_excerpt}</p>
          </div>
          <div className="text-source">
            <p>
              ID: {current.text_b_id} | Pair: {current.pair_id}
            </p>
          </div>
        </div>
      </div>

      <div className="controls">
        <div className="question-row">
          <span className="question-text">
            Which text is easier for students to understand?
          </span>
          <div className="radio-group">
            <label className={choice === "text_a" ? "selected" : ""}>
              <input
                type="radio"
                name="choice"
                value="text_a"
                checked={choice === "text_a"}
                onChange={() => setChoice("text_a")}
              />
              Text A
            </label>
            <label className={choice === "text_b" ? "selected" : ""}>
              <input
                type="radio"
                name="choice"
                value="text_b"
                checked={choice === "text_b"}
                onChange={() => setChoice("text_b")}
              />
              Text B
            </label>
          </div>
        </div>

        <div className="action-row">
          <span className="progress-text">
            {completed.size}/{data.length} trials completed
          </span>
          <div className="buttons">
            <button
              className="btn-rate"
              onClick={submitRating}
              disabled={choice === null || submitting}
            >
              {submitting ? "SAVING..." : "RATE NEXT SET"}
            </button>
            <button className="btn-pause" onClick={() => setPaused(true)}>
              PAUSE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
