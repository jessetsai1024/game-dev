# Design: what to build, and in which order

1. [Find the idea](#1-find-the-idea)
2. [One rule that is the story](#2-one-rule-that-is-the-story)
3. [Build the riskiest part first](#3-build-the-riskiest-part-first)
4. [Levels](#4-levels)
5. [Teach without a help page](#5-teach-without-a-help-page)
6. [Show cause and effect](#6-show-cause-and-effect)
7. [Story in a small game](#7-story-in-a-small-game)
8. [Fear](#8-fear)
9. [Computer opponents](#9-computer-opponents)
10. [What belongs into the first version](#10-what-belongs-into-the-first-version)

## 1. Find the idea

- **Every step has to raise a new question.** Write the game down as a list of steps, and next to each one the question it puts into the player's head ("can I do this in the dark?", "what is behind that?"). Two steps in a row with the same question: cut one. We once built a beautiful toy with one trick, understood at the first touch. Helpers gave it 8 out of 10 from screenshots; the player called it a bit boring and dropped it.
- **Say in one sentence what the player does and why it is not easy.** If you need three abstract ideas before that sentence makes sense, the idea is not ready.
- When the user admires an old game, research it before you propose anything: what exactly was good about it, what do players still talk about, what annoyed them, what did the sequels add, how long is a level, how fast does everything move (see [feel.md](feel.md), section 1). Then write two lists: *what we take* (rhythms, rules, ideas) and *what we do not take* (name, characters, art, music, sounds, level layouts). Say openly in the game that it is a tribute.
- Do not settle for the tribute. Ask what this game has that the old one could not have.
- If they have no subject yet, offer three to five directions in one line each, recommend one, and say why. If they already have one ("a ferry that arrives a day too early"), describe the one game you would make of it, so that they can say yes or correct you. Never a questionnaire.
- Names matter more than you think: offer ten and expect the user to come up with a better one. Then let the name influence the game.

## 2. One rule that is the story

The strongest thing in a small game is one rule that carries the story, so that playing *is* understanding. It also saves an interface. Some that worked for us, as examples of the kind, not to be copied:

- The light the hero carries is their health. Hurt, you see less, but you are also harder to notice. No bar is needed, the whole screen is the bar.
- The hero's scarf is the life bar; it gets shorter.
- The weapon turns back when it touches something, so courage makes it faster.

Test it: explain the rule in one sentence, then explain the story in one sentence. If the two sentences share their most important word, you have it.

One colour, one meaning. If warm light means "alive and safe", no lamp, sign or screen may use it. Write this into the material table that helpers work with, not only into the design document.

## 3. Build the riskiest part first

Ask "what is the most likely reason that this fails?" and build exactly that, small and finished, before anything else.

- For one game that was the hero's look. The agent offered grey boxes that feel good; the user refused: that is easy for an agent. Good feel *together with* a stunning picture is hard, because the character is the hardest part. So the first delivery, two hours in, was one page with the finished hero, all moves, endless enemies and sound, and no level. Its feel never had to be changed again.
- For a toy it was whether the subject stays interesting. That needs two minutes of rough play and no art at all.
- Then one complete level. Then the others: rough, approved, beautiful, one after the other, or all at once if helpers build them. When a rough level is approved, freeze positions, timing and camera, and replace only the looks; prove with a fixed random seed that nothing moved.
- A surprise is spoiled when it is seen in boxes first. Build that level in one go, when tools and testers are mature.

## 4. Levels

- **Cut long levels into short rounds**, each with a name, one new trick and a result line while the game goes on. "There seem to be too few levels" disappeared when 6 levels became 27 rounds of 8 to 35 seconds (time of a good bot; people take longer).
- **One new idea per level**, in this order: see it safely, need it, need it under pressure, meet it combined with an older one. Then stop using it alone.
- Rhythm for action: something new every 1 to 9 seconds, about 4 on average, two quiet moments of 8 to 9 seconds in a two-minute stage, the boss after about two minutes.
- Checkpoints every 5 to 6 seconds of running in a platformer, every 8 to 84 seconds of a bot's time in a story game. Always *before* the trigger of a scene, on ground that still exists when they come back. After a restart rebuild the world from the checkpoint, not from the present.
- **Bosses**: a boss asks for something the level has taught. Its opening comes to the player (it stops in front of them for two seconds), instead of happening far away. Its health cannot drop below the floor of the current phase, or a strong weapon skips the best part.
- **End on something the player will tell somebody.** Plan one idea in the first level that comes back in the last. The idea itself costs nothing, and it got one of the strongest reactions of all.
- Save the biggest picture for a moment without fighting, and keep all text off the screen during the one or two moments the level was built for.
- Draw a level from above before anybody builds it; then everybody works from the same plan.

## 5. Teach without a help page

- **Everything that can be used looks alike, and like nothing else.** Our hook points were small lamps, next to decorative lanterns. The player went round in circles for two minutes. Now each is a floating ring in the colour of the hero's own weapon, a line reaches out from the hand as soon as it is close enough, a word shows the key the first eight times, and an arrow points to it when it is off the screen.
- **Never break a rule you have just taught.** Level 1 taught for a minute that holes hurt, and then its exit was a hole. "Do you have to jump down at the end to finish it?" The floor now gives way by itself.
- Show a gesture next to the thing it is for, in the words of the device in use, one at a time.
- Let a warning light show before something moves. It was noticed and praised at once.
- When nothing has happened for 40 seconds, the game offers help by itself.

## 6. Show cause and effect

**Never hide the decisive step of a scene change behind a flash, a cut or black.** In one level a single big event turns one place into another. Version 1 covered the decisive second with a white flash: "it seems to come from nowhere, why is it designed like that?" Version 2 was one unbroken shot in which you see it happen. Same borrowed pictures, same borrowed music: "so good I want to cry".

- For every transition: cover one frame with your hand. Can a stranger still say what happened, and why?
- If something is not understood, do not explain it, show where it comes from. In a short film about a bee, its strange colours were understood as soon as the camera first flew into the bee's eye.
- A cheap surprise: the same thing from a place where nobody has looked from yet.

## 7. Story in a small game

- Three channels, little of each: what you see, one voice, and things that can be read or heard and are optional.
- What our player remembered were small things that belonged to the story: something hidden that has to be found, a clue that is easy to miss, an idea planted early. Apart from one helicopter, no model, texture or light was ever praised by itself.
- **Trust a quiet clue.** We were sure nobody would notice one small clue. The player worked out the secret from it two chapters early, and still called the ending divine. Do not add a louder clue "to be safe".
- Do not announce surprises, neither in the game nor to the person you build it for: "there is something hidden, tell me when you find it". What the player found that way got some of the warmest words.
- The story never waits for a sound to end, and a sentence can never be skipped by the fire button.
- If the computer can play the game for the player, some people will watch it instead of playing. Decide what it shows them: optional scenes, and which ending.

## 8. Fear

Built from research and shipped; the player liked the story and did not say how frightening it was. Read this as craft, not as proof.

- **Take away, do not add.** Less light, less sound, less to do. A scare is loud because everything else goes quiet (see [sound.md](sound.md)).
- Fear needs a decision: use the light and be seen, or walk in the dark.
- Let people see what hunts them rarely, briefly and in parts. Uneven movement (stands still, then a sudden burst) is more unpleasant than speed.
- Fear leaves slowly. Music tension rises in a tenth of a second and needs ten to fall; a track that switches between "calm" and "fight" tells the player when they are safe.
- A safe place has to be really safe, every time.
- Reading, listening and looking around must never kill. If health drains, it stops a little above zero.
- Warn before the first start about sudden sounds and flashes, offer a slider for them, and offer an easy setting for people who only want the story.

## 9. Computer opponents

- They press the same buttons as the player and know only what they have seen or heard. Difficulty comes from reaction time, aim error and turning speed, not from hidden knowledge. Players suspect cheating; measure it: how often does a bot look straight at a player it has lost for 2.5 seconds? Ours did in 6 to 8 % of the time; looking around at random gives 3 %.
- **Look for places that can be entered but not left**, and for ledges a body cannot step off. Bots stood still for up to 44 seconds until somebody shot them.
- Break stalemates on purpose: the longer nobody scores, the more defenders attack; carriers get stronger, not slower; the dead return in waves.
- Balance weapons by kills per minute *while the weapon is held in a fight*. Share of kills only shows how often it is picked up.
- Beginners are not attacked by three at once: every bot already shooting at the player makes the player a less attractive target.

## 10. What belongs into the first version

Most of this was asked for by the player in one game or another. Put it in before you are asked:

- pause and a menu that open **in every state of the game**, also while dead, watching or on autopilot
- volume for music, effects and voices
- three difficulty settings
- "the computer plays for me", at any time, handed back at the first touch
- the way back to the title, also on the result screen
- choosing a level, at least on the test address
- gamepad, touch and keyboard with the right button names on the screen
- a level can be started again without reloading the page
