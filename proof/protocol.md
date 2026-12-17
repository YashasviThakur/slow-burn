# Socket retention protocol v2

Registered in plan.json at 9ec58db before v2 proof trials. The earlier shift01
belongs to the four-slot v1 replay. It cannot establish this protocol's results.

1. Use one pool and one fresh child per arm. Control, original, then candidate.
   The generator stays in its own process. End the old target before the next.
2. Warm up with five complete cycles (mini uses two). Exclude warmup from
   the slope. At each cycle issue one trigger and five ordinary requests.
   Seed 172026 chooses the slow route. Only the original and candidate arms
   cancel the trigger during middleware. The control completes it.
3. Night uses 256 slots and one cancellation per 30 seconds (1/6 of scheduled
   application requests before saturation). Expected saturation near minute
   130 of the original arm if every slot is retained. The three post-cap cycles
   have no cancellations and run batches of one, two, then three concurrent
   requests, five times per cycle. Separate direct probes check upstream health.
   The mini profile accelerates to six slots and a nominal 1.1 seconds per cycle.
   Each client has a 450 ms deadline, so latency counts include censored timeouts.
4. A local synthetic upstream keeps idle connections for 60 seconds in mini or
   three hours in night. This assumption matters. With stock keepalive, fixture02
   reached five busy sockets and declined to two. When the incoming request
   was explicitly consumed, fixture01 stayed flat. Neither is an outage claim.
   We measure late dispatch attempts separately from arrivals at the upstream.
5. Require slope at least 0.75 busy slots per trigger, R² at least 0.9, final
   effect at least 80% of capacity, a healthy direct probe throughout and queued
   work with normal request failures in all three tail cycles. Require zero
   residual busy slots, queue peaks and normal errors for the control and repair.
   No diagnosis from heap variation alone. A bounded timeout is not proof of
   an infinite hang. Queue numbers count Agent requests, including abandoned ones.
6. Persist every cycle with fsync and a monotonic timestamp. Observe target and
   driver separately. File descriptors on Linux, process handles on Windows
   at first/last cycle and every tenth cycle. The Linux soft limit must exceed
   twice the pool plus 128. No POSIX ulimit exists on Windows. Post-GC heap and
   GC durations include instrumentation. Throughput is successful ordinary
   responses per scheduled cycle second. Do not extrapolate to production.

