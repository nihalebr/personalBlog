---
author: nihalebr
pubDatetime: 2026-12-22T09:00:00+05:30
title: "The Boot Sequence in 5 Levels, Level 2: Explained to a Teenager 🔌"
postSlug: boot-sequence-level-2-teenager
featured: false
tags:
  - linux
  - boot
  - boot-sequence-5-levels
description: "Power, firmware, boot loader, kernel and everything else: the boot sequence in five steps, for a teenager. Part 2 of 5."
---

In [Level 1](/posts/boot-sequence-level-1-child) the boot sequence was a relay race. Now let's look at what the runners actually are.

This post is part of a five-part series that explains the boot sequence five times, like WIRED's 5 Levels videos, each level going deeper than the last:

- [Level 1: Child](/posts/boot-sequence-level-1-child)
- **Level 2: Teenager** (you are here)
- Level 3: College student, out Dec 24
- Level 4: Grad student, out Dec 26
- Level 5: Expert, out Dec 27

## Level 2: Teenager

The brain of your computer is the CPU. When you press the power button, the CPU does not know anything yet. It has no apps, no Windows or Linux, nothing. So how does it start?

![Five steps: power, firmware, boot loader, kernel, then everything else](/images/boot-sequence/five-steps.svg)

**Step 1, power.** The button does not actually switch the computer on. It is more like a doorbell. It tells the power supply "please start", and the power supply waits until its voltages are steady before it lets the CPU begin.

**Step 2, firmware.** The CPU runs a small program stored on a chip on the motherboard, not on your SSD. This program is called the firmware. Older computers called it the BIOS, newer ones use UEFI. It checks that the hardware works (this is the POST, the power-on self test, and the reason some PCs beep), and then it looks for something on the disk that it can start.

**Step 3, the boot loader.** That something is the boot loader. On Linux it is usually GRUB, on Windows it is Windows Boot Manager. If you have ever seen a menu for a few seconds that lets you choose between Windows and Linux, that was the boot loader. Its job is to load the kernel.

**Step 4, the kernel.** The kernel is the core of the operating system. It is the part that talks directly to the hardware: memory, disks, keyboard, Wi-Fi.

**Step 5, everything else.** The kernel starts one first program, and that program starts everything else: networking, sound, the desktop, and finally the login screen.

Two fun facts. First, the word "boot" comes from "bootstrapping", from the old phrase about pulling yourself up by your own bootstraps, because the computer has to start itself with almost nothing. Second, if your laptop feels slow to start, it is usually not Linux or Windows being slow. Most of the waiting happens in the firmware, before the operating system has even started.

In Level 3, out Dec 24, we go from five steps to all ten runners, with commands to watch each one on your own machine.
