---
author: nihalebr
pubDatetime: 2026-12-21T09:00:00+05:30
title: "The Boot Sequence in 5 Levels, Level 1: Explained to a Child 🔌"
postSlug: boot-sequence-level-1-child
featured: true
tags:
  - linux
  - boot
  - boot-sequence-5-levels
description: "A relay race inside your computer: the boot sequence explained to a child, the first of five levels that each go deeper."
---

You press a button, and about ten seconds later you are looking at a login screen. In between, around ten different pieces of hardware and software take turns running your computer. Each one does a small job, hands over to the next, and gets out of the way.

I put together a talk on this for the Tirunelveli Tech Community meetup, and this series borrows its format from WIRED's 5 Levels: one topic, explained five times, each level going deeper than the last. One idea holds at every level: **do one job, hand over, vanish.**

Here is the plan, one level every day or two:

- **Level 1: Child** (you are here)
- [Level 2: Teenager](/posts/boot-sequence-level-2-teenager)
- Level 3: College student, out Dec 24
- Level 4: Grad student, out Dec 26
- Level 5: Expert, out Dec 27

We start at the very beginning.

## Level 1: Child

Have you ever watched a relay race? One runner runs as fast as they can, then passes a stick called a baton to the next runner, and that runner takes off. Nobody runs the whole race alone.

Your computer starts up the same way. It has a team of runners inside it.

![Four runners pass a baton: check the power, take attendance, wake the OS, show the login. Then it is your turn.](/images/boot-sequence/relay.svg)

- The first runner checks that the electricity coming in is steady and safe.
- The next one takes attendance, like a teacher in the morning, to make sure the memory, the keyboard and the screen are all there.
- Another one finds the operating system sleeping on the disk and wakes it up.
- The last runner puts the login screen in front of you and hands the baton to you.

If any runner drops the baton, the race stops and the screen stays black. That is why a computer sometimes gets stuck while it is starting.

Tomorrow, in Level 2, we give each runner a real name.
