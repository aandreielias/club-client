<script lang="ts">
  import { bus, session } from '../../lib/container';
  import { WINDOW_OPEN } from '../../channels';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { Resource } from '../../lib/state/Resource.svelte';
  import { ZonedClock } from '../../lib/time/ZonedClock';
  import Button from '../../ui/Button.svelte';
  import { MEETING_CHANGED } from './events';
  import { meetingsApi, seesMeetings } from './services';

  /** Start page banner: meetings running now that the member sees, one click to join. */
  const clock = session.clock;
  const running = new Resource(async () =>
    seesMeetings() ? (await meetingsApi.list(clock.startOfDay(ZonedClock.addDays(clock.today(), -1)))).filter((m) => m.status === 'OPEN') : [],
  );
  void running.load();
  useBus(bus, MEETING_CHANGED, () => void running.load());
</script>

{#each running.value ?? [] as meeting (meeting.id)}
  <div class="banner" role="status">
    <span><strong>{meeting.title}</strong> läuft gerade.</span>
    <Button variant="primary" onclick={() => bus.publish(WINDOW_OPEN, { kind: 'meeting', id: meeting.id })}>Teilnehmen</Button>
  </div>
{/each}

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    padding: var(--space-sm) var(--space-md);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius-lg);
    background: var(--color-accent-soft);
  }
</style>
