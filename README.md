# Slow Burn

Can a healthy request still get through after downstream cancellations?

Node 26.2.0 • npm ci --ignore-scripts • npm test

A loopback regression lab based on [unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199).
Uses real httpxy 0.5.6 with a reduced four-slot pool and a simulated downstream close.
Compares an unchanged proxy, doubled capacity and a local pre-dispatch guard.
The mitigation follows the issue reporter’s suggestion. No upstream changes.

