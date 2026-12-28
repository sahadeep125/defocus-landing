/* What people can try on the home page: the mascot, the pause, and dressing it up. */

const find = (selector) => document.querySelector(selector);

/* The mascot in the hero answers a tap, with the words it uses in the app. */
const TAP_LINES = [
  "Hehe, that tickles!",
  "Every minute you focus helps me grow.",
  "You can put the phone down. I'll be here.",
  "Nice to see you! Now, back to your day?",
];
let taps = 0;
find("[data-hero-friend]").addEventListener("click", () => {
  find("#hero-says").textContent = TAP_LINES[taps++ % TAP_LINES.length];
  find("[data-hero-friend] .mascot").dataset.mood = "idle";
});

/* The pause before a blocked app, as in the app: breathe, wait, then choose. */
const BREATH_MS = 4000;
const WAIT_SECONDS = 7;
const demo = find("[data-demo]");
const friend = find("[data-demo-friend]");
const title = find("[data-demo-title]");
const text = find("[data-demo-text]");
const stay = find("[data-demo-stay]");
const wait = find("[data-demo-wait]");
let timesSaidNo = 0;
let timers = [];

function show(state, mood, heading, words) {
  timers.forEach(clearInterval);
  timers = [];
  demo.dataset.demo = state;
  friend.dataset.mood = mood;
  title.textContent = heading;
  text.textContent = words;
}

function breathe() {
  show("pause", "calm", "Breathe in", "Do you still want to open it?");
  stay.textContent = "Stay focused";
  let left = WAIT_SECONDS;
  let isIn = true;
  const count = () => {
    wait.disabled = left > 0;
    wait.textContent = left > 0 ? `Open in 00:0${left}` : "Open for 5 min";
  };
  count();
  timers.push(
    setInterval(() => {
      if (left > 0) left--;
      count();
    }, 1000),
    setInterval(() => {
      isIn = !isIn;
      title.textContent = isIn ? "Breathe in" : "Breathe out";
    }, BREATH_MS),
  );
  title.focus({ preventScroll: true });
}

function end(state, mood, heading, words) {
  show(state, mood, heading, words);
  stay.textContent = "Try again";
  stay.focus({ preventScroll: true });
}

for (const app of document.querySelectorAll("[data-open]")) app.addEventListener("click", breathe);
stay.addEventListener("click", () => {
  if (demo.dataset.demo !== "pause") {
    show("start", "calm", "", "");
    find("[data-open]").focus({ preventScroll: true });
    return;
  }
  timesSaidNo++;
  const times = timesSaidNo === 1 ? "once" : `${timesSaidNo} times`;
  end("resisted", "happy", "I felt that!", `You said no ${times} today. I grow a little each time.`);
});
wait.addEventListener("click", () => {
  end("opened", "idle", "Open for 5 min", "It locks again by itself. I'm still here, and I didn't shrink.");
});

/* Growth, outfits and places. */
const dressed = find("[data-grow-friend]");
const postcard = find("[data-postcard]");
const nameOf = (kind) => find(`[data-pick=${kind}] input:checked + span`).textContent.toLowerCase();

for (const picker of document.querySelectorAll("[data-pick]")) {
  picker.addEventListener("change", ({ target }) => {
    if (picker.dataset.pick === "place") {
      postcard.style.backgroundImage = `url(assets/places/${target.value}.svg)`;
      return;
    }
    dressed.dataset[picker.dataset.pick] = target.value;
    const outfit = dressed.dataset.wear ? `wearing: ${nameOf("wear")}` : "without an outfit";
    dressed.setAttribute("aria-label", `The mascot as a ${nameOf("stage")}, ${outfit}`);
  });
}
