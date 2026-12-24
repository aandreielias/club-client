<script lang="ts">
  import SectionHeading from '../../ui/SectionHeading.svelte';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { MAIL_SETTINGS_CHANGED } from './events';
  import { settings } from '../../settings';
  import { removeRecord } from '../../lib/detail/removeRecord';
  import { Action } from '../../lib/state/Action.svelte';
  import { SettingsDraft } from '../../lib/state/SettingsDraft.svelte';
  import { bus, directory } from '../../lib/container';
  import { boardSettings } from '../members/services';
  import { ownersText } from './ownersText';
  import Field from '../../ui/Field.svelte';
  import Select from '../../ui/Select.svelte';
  import SettingsForm from '../../ui/SettingsForm.svelte';
  import SettingsList from '../../ui/SettingsList.svelte';
  import { ADDRESS_PATTERNS, type MailSettings } from './model';
  import { mailApi, mailboxes, mailCenter } from './services';

  /**
   * Einstellungen › Postfächer (admin/board): the club's mail domain and daily limit, then which club address each member reads and
   * the shared ones per role; each opens in the window.
   */
  const load = new Action();
  const reload = () => void load.run(() => mailboxes.load());
  reload();
  void boardSettings.load();
  void directory.loadTeams();

  const draft = new SettingsDraft<MailSettings>({
    domain: null,
    dailyLimit: 200,
    keepsMail: true,
    personalFor: 'ALL',
    addressPattern: 'FIRSTLAST',
    maxRecipients: 50,
  });
  const PERSONAL_FOR = [
    { value: 'ALL', label: 'Alle mit eigenem Login' },
    { value: 'CLUB_MEMBERS', label: 'Nur Vereinsmitglieder (mit Mitgliedsart)' },
    { value: 'NONE', label: 'Niemand automatisch' },
  ] as const;
  const settingsLoad = new Action();
  void settingsLoad.run(async () => draft.load(await mailApi.settings()));
  useBus(bus, MAIL_SETTINGS_CHANGED, () => void mailApi.settings().then((s) => draft.refresh(s)));

  const rows = $derived(
    mailboxes.items.map((m) => ({
      key: m.id,
      label: m.address,
      detail: [...new Set([m.name, m.memberId ? (m.memberName ?? 'Mitglied') : ownersText(m.owners)])].join(' · '),
      tags: m.memberId ? [] : ['geteilt'],
      archived: false,
      inUse: false,
    })),
  );

  function ops(id: string) {
    return {
      delete: async () => {
        await mailApi.deleteMailbox(id);
        await mailCenter.mailboxes.load();
      },
      archive: async () => {}, // never in use: removeRecord deletes
      reload: () => mailboxes.load(),
    };
  }
</script>

<div class="stack">
  <SettingsForm
    title="E-Mail des Vereins"
    intro="Alle Postfach-Adressen enden auf die Mail-Domain; neue Mitglieder bekommen eine persönliche Adresse nach dem gewählten Muster."
    {draft}
    onsave={(value) =>
      mailApi.saveSettings({ ...value, domain: value.domain?.trim() || null }).then(async (saved) => {
        await mailboxes.load(); // a new domain gives every member without one a personal mailbox
        return saved;
      })}
  >
    {#if settingsLoad.error}
      <p class="muted small">Die Einstellungen konnten nicht geladen werden.</p>
    {:else}
      <div class="grid-2">
        <Field label="Mail-Domain" hint="Etwa mein-verein.at">
          <input
            bind:value={() => draft.value.domain ?? '', (v) => (draft.value.domain = v || null)}
            placeholder="mein-verein.at"
            autocomplete="off"
          />
        </Field>
        <Field
          label="Persönliches Postfach für"
          hint="Wer beim Einladen automatisch eine persönliche Adresse bekommt. Einzelne vergibst du unten selbst."
        >
          <Select bind:value={draft.value.personalFor} options={PERSONAL_FOR} />
        </Field>
        <Field label="Empfänger pro Tag" hint="So viele Empfänger darf ein Mitglied an einem Tag anschreiben (Schutz vor Spam).">
          <input type="number" min="1" max={settings.mail.maxDailyLimit} bind:value={draft.value.dailyLimit} class="short" />
        </Field>
        <Field label="Muster der Adresse" hint="Wie persönliche Adressen gebildet werden; bestehende bleiben.">
          <Select bind:value={draft.value.addressPattern} options={ADDRESS_PATTERNS} />
        </Field>
        <Field label="Empfänger pro Mail" hint="Höchstens so viele Empfänger in einer Mail, nicht mehr als pro Tag.">
          <input type="number" min="1" max={draft.value.dailyLimit} bind:value={draft.value.maxRecipients} class="short" />
        </Field>
      </div>
    {/if}
  </SettingsForm>
  {#if !settingsLoad.busy && !settingsLoad.error && !draft.value.keepsMail}
    <p class="banner" role="status">
      Noch kein Mail-Anbieter angebunden: E-Mails an Vereinsadressen gehen verloren, gesendete werden nicht zugestellt. Postfächer und Adressen lassen
      sich trotzdem schon anlegen.
    </p>
  {/if}

  <section class="stack">
    <SectionHeading
      title="Postfächer"
      hint="Persönliche Postfächer gehören einem Mitglied, geteilte (etwa vorstand@) allen mit einer der Rollen, einem der Ämter, den Trainer:innen einer Mannschaft und den gewählten Mitgliedern. Die E-Mails selbst bleiben beim Mail-Anbieter."
    />
    <SettingsList
      {rows}
      kind="mailbox"
      newLabel="Neues Postfach"
      onremove={(row) => removeRecord(bus, row, 'Postfach', ops(row.key))}
      loading={load.busy && !mailboxes.items.length}
      error={load.error}
      onretry={reload}
      emptyText="Noch keine Postfächer. Zuerst die Mail-Domain eintragen, dann Postfächer anlegen."
    />
  </section>
</div>

<style>
  .banner {
    margin: 0;
    padding: var(--space-sm) var(--space-md);
    border-left: 3px solid var(--color-warning);
    color: var(--color-warning);
  }
</style>
