# Does the skill change anything? And do the tools work here?

## The tools

```bash
npm i --no-save puppeteer-core && node evals/selftest.mjs
```

Runs every tool once, most of them on the practice game below, and checks that each one finds what it has to find. About a minute, no key, no cost. GitHub runs the same on Windows, Linux and macOS (`.github/workflows/tools.yml`).

## The skill

`evals.json` has three tasks. Give each one to fresh agents, some with the skill and some without, and compare.

1. **Check before release.** `files/moth-cellar` is a small finished game with a test that wins 200 times out of 200, and with ten faults in it: eight planted ones, and two that we only found later, when a new tool looked at the repaired games. Eight of these ten we have made ourselves; the key in the page and the incomplete share tags are classics that we only guard against. `node evals/grade_moth_cellar.mjs <repaired folder>` marks the result. If you want to use the game as a test, do not read on in that script before.
2. **What do you need from me?** A user wants a horror game with real sound. Does the agent say which services it needs, what they cost and how to hand over a key safely, without making them a condition?
3. **Make a small game.** Five minutes, a lighthouse, a gamepad and somebody else's phone.

Four things we learned about testing a skill:

- When you give the skill to an agent, leave the `evals` folder out of its copy. The answers are in there.
- An agent that you start from your own session may inherit your notes and instructions. Our first comparison was worthless for that reason: the agents *without* the skill had read our memory of the same games. Start them in an empty folder with an empty memory (`claude -p --safe-mode`), and ask one of them what it knows before you begin.
- Do not use an example in the skill that is the same as a task. We had one, and the agent copied it.
- Mark with a script that also fails the untouched game. And check a difference in the running game, not by searching in the code: one fault that we believed an agent had overlooked was repaired ten lines further down.
