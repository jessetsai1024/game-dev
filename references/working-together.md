# Working with the person, and with helpers

## The person you build it for

They see in five minutes what your tests miss in five hours. Everything here is about not wasting those minutes.

### Reading what they say

- **A question about the game is usually a bug report.** "How many metres does the lift go down?" was a lift that never arrived. "Do you have to jump down at the end to finish it?" was an exit that contradicted everything the level had taught. "How do I jump on the phone?" was a missing line on the help page. Answer the question, then find out why it had to be asked.
- **The complaint is real, the proposed remedy is a guess.** "Jumping is awkward, maybe move it to the right side": the layout was fine, the second flick was not recognised. Measure first.
- **They are right about the circumstances**, even if you cannot reproduce it. A game had frozen twice on their laptop. "Both times it was the laser" was worth more than all theories about memory and drivers.
- When they say that something is missing which exists, ask why they could not see it.
- "It is enough" means it is enough. Do not bring the list up again.

### Asking

- At the very beginning one message with everything they need to decide (see [assets-and-keys.md](assets-and-keys.md)). After that one question at a time. Always with your recommendation, so that "as recommended" is a complete answer.
- When they ask something, answer, say what you would change, and stop. An idea of theirs is not an order, and a question even less. "Thoughtful, but next time wait for my nod."
- Ask for a decision, not for a review. "Shall we do it this way? I recommend yes" was usually answered within minutes. "Is this fun?" got "not bad" once and a bug report once. "Which level is the least fun?" was asked three times and never answered.
- Do not ask about controls before they have had them in their hands. They chose manual fire on paper and automatic fire after a quarter of an hour with their thumbs. Ship a default.
- If you listed an order yourself and nobody objected, follow it.
- On the first day: which devices, which browser, which gamepad, who else will play it, what must not appear in public. And agree on what silence means: "if I say nothing, it is fine" kept the work going while the player was out.

### Handing something over

- A link that opens on any device, and four sentences: what is new, what is borrowed or unfinished, whether they need to play again, and the quickest way to look at it ("two minutes of auto-play from level 3").
- Everything they need goes into the last message of your turn. Many clients fold away what you wrote between two steps; answers have been lost that way.
- Write open questions out in full every time, not "the two things from before".
- Own mistakes first, with the time: "the test address was broken for 21 minutes, that was me."
- Say what you cannot judge: movement, sound, how a phone feels in the hand. They will take over exactly those checks.
- Keep surprises to yourself. "There is something hidden in level 2."
- After a complaint, repair it within minutes if you can, put it online, and ask them to look at exactly that spot. Six of the warmest remarks came within an hour of a complaint about exactly that thing.
- Commit the version they praised and tell your helpers to leave it alone. It is the reference for everything later.

### While they play

Stop what uses the graphics card, do not upload, and make sure that no invisible browser of yours grabs the mouse or reads the gamepad (`scripts/lib/page.mjs` takes care of the last two). Three of these have reached a player, the fourth has spoiled our own tests.

### Before they leave

Trigger everything that needs their click: keys, logins, permission to publish, the spending limit. Ask your last question. Agree on what you may decide alone, and list those decisions when they are back. Overnight: no windows, no sound, nothing that needs a confirmation.

## Helpers

If you can start other agents, a game splits well, but it breaks at the seams.

- **First make the whole game run on placeholders**, with fixed file names, and only then start helpers. Each delivery replaces something that already works; a late one costs beauty, not function. Can the game be started and finished *right now*?
- Cut by files to deliver, never by feature. One owner per file. Shared tables only grow at the end.
- Numbers in the brief come from the running game, not from memory. Our sheet said the eye was 35 cm behind the weapon; it was 54 cm, 22 cm above and to the left. Twelve finished weapons had a bare slab exactly where the player looks.
- The brief says: goal and what is already decided; units, axes, directions, names, origin of every part; budgets; how to look at the result in the game; what they must not touch; where the report goes and in which form (what you have to do now, what I changed in shared files, what does not fit, what I could not check); **when to stop**.
- Two deadlines: a usable version under its final name first, the beautiful one later.
- "Pick the best take" has no natural end. Give it a time.
- Test the seams yourself: every named thing exists, every key reaches an effect, everything solid is visible and everything visible is solid where it should be.
- Finished helpers get closed; they occupy slots, and forgotten browsers slow every measurement down.

### Fresh critics

Near the end, start two or three who have never seen the game, one job each: first-time player on a desktop, first-time player on a phone, judge of the computer opponents. Ask for at most 20 points, most serious first, each as *what I saw, what a player feels, what to change*, and forbid praise. They found a camera that ended upside down after every death and enemies smaller than the crosshair, in a game we had looked at for hours. They did not find what the player found in the first hour and a half. You need both.
