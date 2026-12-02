# ✦ Mnemosyne — Memory Palace Engine

**Paste anything you want to remember. It becomes a palace you can walk.**

Mnemosyne is a complete memory-training application in **one offline HTML file**.
No installs, no accounts, no internet, no tracking. Double-click `Mnemosyne.html` and it runs.

## What it does

The **method of loci** (memory palaces) is the most powerful memorization technique
humans have ever found — it's what every memory champion uses. Almost nobody uses it,
because building a palace by hand is slow and tedious.

Mnemosyne removes the tedium:

1. **Paste your material** — a list, vocabulary pairs (`word = meaning`), a whole
   speech, or raw numbers.
2. **It builds the palace** — items are placed along a route through procedurally
   illustrated rooms (a candlelit manor, an observatory, a moonlit garden, a galleon,
   a forest temple), five loci per room.
3. **It conjures the images** — every locus gets a deliberately bizarre, multi-sensory
   mnemonic scene (bizarre sticks; that's the science). Numbers are encoded into
   picturable words with the classical **Major system**. Lists get a bonus
   **story-chain** linking item to item. Don't like an image? Hit 🎲 for a new one.
4. **Walk it** — an illustrated walkthrough, locus by locus, keyboard-driven.
5. **Keep it forever** — a built-in **FSRS-style spaced-repetition scheduler** quizzes
   you on each locus right before you'd forget it, with streaks, retention stats and
   a 12-week heatmap.

## Quick start

- Open `Mnemosyne.html` in any modern browser.
- A demo palace, *The Art of Memory*, is waiting — it teaches the technique using itself.
- Hit **+ New palace**, paste something real (your next presentation, 20 Spanish verbs,
  your passport number), and walk it.
- Come back when the **Review** badge lights up. That's the whole habit.

## Keyboard

| Where | Keys |
|---|---|
| Walkthrough | `←` `→` walk, `Esc` exit |
| Review | `Space` reveal, `1`–`4` grade, `Esc` exit |

## Your data

Everything lives in your browser's local storage. **Stats → Export backup** writes a
JSON file you can re-import anywhere — the file is the database.

---

Built as a single self-contained artifact: procedural SVG scene engine, mnemonic
imagery generator, Major-system number encoder, and spaced-repetition scheduler,
all embedded. Named for Mnemosyne, Greek titaness of memory and mother of the Muses.
