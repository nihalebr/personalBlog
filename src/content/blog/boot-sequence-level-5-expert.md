---
author: nihalebr
pubDatetime: 2026-12-27T09:00:00+05:30
title: "The Boot Sequence in 5 Levels, Level 5: Explained to an Expert 🔌"
postSlug: boot-sequence-level-5-expert
featured: false
tags:
  - linux
  - boot
  - security
  - boot-sequence-5-levels
description: "Trust and time: the PSP and Boot Guard, verified versus measured boot, unified kernel images, boot timing and PID 1 in containers. Part 5 of 5."
---

This is the last level. [Level 4](/posts/boot-sequence-level-4-grad) covered how each handoff works. Here the sequence itself stops being the interesting part, and the conversation turns to who you trust and where the time goes.

This post is part of a five-part series that explains the boot sequence five times, like WIRED's 5 Levels videos, each level going deeper than the last:

- [Level 1: Child](/posts/boot-sequence-level-1-child)
- [Level 2: Teenager](/posts/boot-sequence-level-2-teenager)
- [Level 3: College student](/posts/boot-sequence-level-3-college)
- [Level 4: Grad student](/posts/boot-sequence-level-4-grad)
- **Level 5: Expert** (you are here)

## Table of contents

## Level 5: Expert

At expert level the conversation stops being about the sequence and turns into two arguments: who do you trust, and where does the time go.

### The x86 cores are not first

The reset vector story from Level 3 is a useful simplification. On modern x86 the first code runs on a different processor entirely. On AMD Zen, the Platform Security Processor, an ARM core inside the CPU package, boots from its own ROM, verifies and loads firmware from the SPI flash and trains DRAM, all before the x86 cores are released from reset. On Intel, the CSME and Boot Guard verify the initial boot block against a key fused into the chipset. By the time the x86 core fetches `0xFFFFFFF0`, a lot has already happened and a lot has already been trusted.

### Verified boot versus measured boot

Secure Boot is a gate: PK signs KEK, KEK signs updates to `db` and `dbx`, and binaries are allowed or refused against those lists. Shim is signed by Microsoft's third-party UEFI CA, carries the distro's certificate, and adds MOK so you can enroll your own key, which is what you end up doing for DKMS modules like NVIDIA's. When the kernel boots with Secure Boot on, most distros also enable lockdown, which blocks unsigned modules, raw access to `/dev/mem` and kexec of unsigned kernels.

Revocation is the weak spot. `dbx` lives in a small amount of NVRAM, and BootHole in 2020 showed that revoking every vulnerable GRUB build by hash doesn't scale. SBAT is the answer: components carry a generation number, and shim refuses anything below the minimum generation instead of listing hashes.

![Verified boot checks signatures for firmware, shim, GRUB and the kernel, but not the initramfs or command line. Measured boot records every stage into TPM PCRs.](/images/boot-sequence/verified-vs-measured.svg)

Measured boot is a record instead of a gate. Each stage hashes the next one into a TPM PCR before running it: firmware code into PCR 0, the boot loader into PCR 4, the Secure Boot policy into PCR 7, and GRUB measures its commands and files into PCRs 8 and 9. Nothing is blocked, but you can prove afterwards what ran, or seal a secret to it. For example, this binds a LUKS key slot to the Secure Boot state, so the disk only unlocks automatically if that state hasn't changed:

```bash
systemd-cryptenroll --tpm2-device=auto --tpm2-pcrs=7 /dev/nvme0n1p3
```

### The gap in the classic chain

Here is the part that bothers me. In the traditional shim, GRUB, kernel flow, the kernel is signed but the initramfs and the kernel command line are not. Anyone at an unlocked GRUB prompt can add `rd.break` or `init=/bin/bash`, and the initramfs is generated locally on every machine, so nobody can sign it centrally. That is exactly the code that asks for your LUKS passphrase.

Unified Kernel Images close that gap. A UKI bundles systemd-stub, the kernel, the initramfs, the command line and `os-release` into a single PE binary that is signed as one unit, and systemd-stub measures it into PCR 11. Combined with systemd-boot, the chain becomes firmware, small boot manager, one signed blob. My bet is that this becomes the default over the next few years, partly because GRUB carries a lot of parser code (many filesystems, scripting, fonts) that sits before the kernel and has to be perfect.

### Where the time goes

On a mid-range laptop with an NVMe disk, a typical cold boot looks like this:

![A 9.3 second boot: firmware and POST 4.2 s, GRUB 1.0 s, kernel 0.8 s, initramfs 0.7 s, systemd 2.1 s, greeter 0.5 s](/images/boot-sequence/boot-time.svg)

The firmware is most of it, and memory training is most of the firmware, especially on DDR5 after a hardware change. Fast boot and memory context restore exist to skip it. `systemd-analyze` shows the firmware and loader times only if the boot loader reports them (systemd-boot does), so on many GRUB machines you'll only see kernel, initrd and userspace.

Two habits help when optimizing. Read `systemd-analyze critical-chain` rather than `blame`: `blame` lists how long each unit took, but parallel units don't add up, and only the critical chain delays the login prompt. And build a host-only initramfs (dracut's `hostonly`, the default on RHEL) so it carries the drivers this machine needs rather than every driver the distro ships.

### The DevOps view

In the cloud you never see the GRUB menu, so debugging moves to the serial console. On EC2, `aws ec2 get-console-output` or the EC2 Serial Console is how you find out which runner dropped the baton on a machine that won't come back. Nitro instances support UEFI boot, UEFI Secure Boot and NitroTPM, so everything above applies to cloud instances too.

At the other extreme, Firecracker microVMs skip the firmware runner entirely and load the kernel straight into memory, which is a big part of why they boot in a fraction of a second.

And containers don't boot at all. There is no firmware, no kernel and no initramfs, just a new PID namespace where your application becomes PID 1. That seat is still special: the kernel gives PID 1 no default signal handlers, so an app that never installs a SIGTERM handler simply ignores `docker stop` until it gets killed, and PID 1 is also expected to reap orphaned zombie processes. That is why tiny inits like `tini` (or `docker run --init`) exist. Same seat, new person, same responsibilities.

## Same shape, other names

Windows runs the same relay with different runners:

| Linux | Windows |
| --- | --- |
| `shimx64.efi` / `grubx64.efi` | `bootmgfw.efi` |
| GRUB loading the kernel | `winload.efi` |
| `vmlinuz` | `ntoskrnl.exe` |
| initramfs | boot-start drivers |
| systemd | `smss.exe`, `wininit.exe`, `services.exe` |
| GDM and PAM | `winlogon.exe` and LogonUI |

Different names, same idea. You pressed one button, and ten runners each did one job, handed over and vanished.

If you try one thing tonight, make it this:

```bash
systemd-analyze critical-chain
```
