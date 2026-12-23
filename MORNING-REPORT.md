# Morning report, night01

![Two canteens of 256 stools that differ by one stool](assets/morning-report.svg)

<details>
<summary><b>Answer</b> (look for the empty stool first)</summary>

Both. The left one is one hang-up from full, and an alert on timeouts says nothing about it.

**07:25:09:** 255 of 256 sockets busy, 0 timeouts. One stool is still free.

**07:25:40**, thirty seconds later: the last stool is gone. 256 busy, 5 timeouts.

By 07:27:10, 35 requests had timed out.

</details>

## What we did

Night of 18 December 2026 (IST). Three runs of 264 cycles, 30 s each:

1. A healthy control, where clients waited for their answer.
2. The original code, with clients hanging up early. Then Detective and Fixer (Tirion agents) took 27 s to read the leak
   and write one line.
3. The same hang-ups against that line. The Verifier is plain code, not a model.

| Copy | Most sockets busy | Timeouts at 450 ms |
|---|---:|---:|
| Healthy control | 0 / 256 | 0 |
| Original code | 256 / 256 | 35 |
| With the one line | 0 / 256 | 0 |

## What we fixed

Nothing in your code yet. We propose one line, before the request is forwarded:

```js
if (res.destroyed || res.closed || res.writableEnded) return;
```

It stops clients who have already left from taking new sockets. It does not free sockets that are already stuck.

## What went wrong, and what this does not show

- The first control run was interrupted with nothing saved, and had to run again.
- This is a lab setting: the upstream kept connections open for 3 hours. With Node's usual 5 s only
  [19 of 256 sockets fill](docs/keep-alive.md).
- One host, one seed. The quiet first two hours were set by the test design.
- In [two later repeat runs](docs/recovery-report.md) the laptop lost power and a person restarted them.

## Needs you

Read the one line and decide whether to merge it. **Nothing has been merged.**

---

The crew's agents did not write this page. [`proof/wake.js`](proof/wake.js) built it after the run from the
[saved night01 traces](evidence/night01/). Which stool is empty in the picture is our choice; the counts are not.
