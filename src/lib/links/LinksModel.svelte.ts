import { settings } from '../../settings';
import { Action } from '../state/Action.svelte';
import { Resource } from '../state/Resource.svelte';
import type { LinksApi } from './LinksApi';
import type { FileOption, FileRef, ItemOption, Links, Need } from './model';

/**
 * "Benötigt" list and attachments of one appointment or task: the saved state plus the draft of one
 * change, saved at once (`change`). Deleted entries stay until removed; the server keeps them, but refuses adding them anew.
 */
export class LinksModel {
  readonly links: Resource<Links>;
  /** Inventory for the item picker, loaded when the picker opens. */
  readonly items: Resource<ItemOption[]>;
  readonly save = new Action();

  #found: FileOption[] = [];
  needs = $state<Need[]>([]);
  files = $state<FileRef[]>([]);

  readonly itemChoices: ItemOption[];
  readonly valid: boolean;

  /** `owner` is the resource path, e.g. `/api/v1/appointments/a-1`. */
  constructor(
    private readonly api: LinksApi,
    readonly owner: string,
  ) {
    this.links = new Resource(() => this.api.get(this.owner));
    this.items = new Resource(() => this.api.items());
    this.itemChoices = $derived((this.items.value ?? []).filter((o) => !this.links.value?.needs.some((n) => n.itemId === o.id)));
    this.valid = $derived(this.needs.every((n) => LinksModel.quantityError(n.quantity) === null));
  }

  load(): Promise<void> {
    return this.links.load();
  }

  get isEmpty(): boolean {
    const links = this.links.value;
    return !links || (links.needs.length === 0 && links.files.length === 0);
  }

  /** One change on a copy of the saved lists, saved at once. False when it was invalid or the save failed. */
  async change(apply: () => void | Promise<unknown>): Promise<boolean> {
    const links = this.links.value ?? { needs: [], files: [] };
    this.needs = links.needs.map((n) => ({ ...n }));
    this.files = links.files.map((f) => ({ ...f }));
    await apply();
    return this.commit();
  }

  addItem(itemId: string, quantity = 1): void {
    const option = this.items.value?.find((o) => o.id === itemId);
    if (!option || this.needs.some((n) => n.itemId === itemId)) return;
    this.needs.push({ itemId, name: option.name, quantity, stock: option.stock, deleted: false, places: [] });
  }

  removeItem(itemId: string): void {
    this.needs = this.needs.filter((n) => n.itemId !== itemId);
  }

  /** Item picker: inventory entries not listed yet whose label contains the query. */
  findItems(query: string): ItemOption[] {
    const q = query.trim().toLocaleLowerCase();
    return this.itemChoices.filter((o) => o.label.toLocaleLowerCase().includes(q));
  }

  /** File picker: visible files not attached yet whose name contains the query (server search). */
  async findFiles(query: string): Promise<FileOption[]> {
    const hits = await this.api.files(query, settings.links.fileResults);
    this.#found = hits;
    return hits.filter((h) => !this.links.value?.files.some((f) => f.id === h.id));
  }

  addFile(fileId: string): void {
    const option = this.#found.find((o) => o.id === fileId);
    if (option && !this.files.some((f) => f.id === fileId)) this.files.push({ ...option.file });
  }

  /**
   * A file dragged in: looked up by name through the same search as the picker, so only files the
   * editor may attach get in. False when it is not found.
   */
  async dropFile(fileId: string, name: string): Promise<boolean> {
    if (!this.files.some((f) => f.id === fileId)) {
      this.#found = await this.api.files(name, settings.links.fileResults);
      this.addFile(fileId);
    }
    return this.files.some((f) => f.id === fileId);
  }

  removeFile(fileId: string): void {
    this.files = this.files.filter((f) => f.id !== fileId);
  }

  private async commit(): Promise<boolean> {
    if (!this.valid) return false;
    const saved = await this.save.attempt(() =>
      this.api.set(
        this.owner,
        this.needs.map((n) => ({ itemId: n.itemId, quantity: n.quantity })),
        this.files.map((f) => f.id),
      ),
    );
    if (saved) this.links.set(saved);
    return !!saved;
  }

  downloadUrl(file: FileRef): Promise<string> {
    return this.api.downloadUrl(file.id);
  }

  static quantityError(quantity: number): string | null {
    const max = settings.links.maxQuantity;
    return Number.isInteger(quantity) && quantity >= 1 && quantity <= max ? null : `1 bis ${max}`;
  }

  /** More needed than the inventory holds. */
  static short(need: Need): boolean {
    return !need.deleted && need.stock !== null && need.quantity > need.stock;
  }
}
