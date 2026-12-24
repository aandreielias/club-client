/**
 * The app's icon set in one place: name → Lucide icon. Components use `<Icon name="..." />`, never a
 * Lucide import, so the set stays small, consistent and swappable. Only add icons that carry meaning.
 */
import AppWindow from '@lucide/svelte/icons/app-window';
import Archive from '@lucide/svelte/icons/archive';
import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
import Bell from '@lucide/svelte/icons/bell';
import BookUser from '@lucide/svelte/icons/book-user';
import Calendar from '@lucide/svelte/icons/calendar';
import CalendarDays from '@lucide/svelte/icons/calendar-days';
import CalendarOff from '@lucide/svelte/icons/calendar-off';
import Check from '@lucide/svelte/icons/check';
import Gavel from '@lucide/svelte/icons/gavel';
import History from '@lucide/svelte/icons/history';
import ChevronDown from '@lucide/svelte/icons/chevron-down';
import ChevronLeft from '@lucide/svelte/icons/chevron-left';
import ChevronRight from '@lucide/svelte/icons/chevron-right';
import CircleAlert from '@lucide/svelte/icons/circle-alert';
import Circle from '@lucide/svelte/icons/circle';
import CircleCheck from '@lucide/svelte/icons/circle-check';
import CircleHelp from '@lucide/svelte/icons/circle-question-mark';
import Info from '@lucide/svelte/icons/info';
import Command from '@lucide/svelte/icons/command';
import Copy from '@lucide/svelte/icons/copy';
import Download from '@lucide/svelte/icons/download';
import ExternalLink from '@lucide/svelte/icons/external-link';
import FileText from '@lucide/svelte/icons/file-text';
import Folder from '@lucide/svelte/icons/folder';
import Funnel from '@lucide/svelte/icons/funnel';
import FolderInput from '@lucide/svelte/icons/folder-input';
import House from '@lucide/svelte/icons/house';
import Inbox from '@lucide/svelte/icons/inbox';
import ListChecks from '@lucide/svelte/icons/list-checks';
import LogOut from '@lucide/svelte/icons/log-out';
import Menu from '@lucide/svelte/icons/menu';
import Mic from '@lucide/svelte/icons/mic';
import MicOff from '@lucide/svelte/icons/mic-off';
import PhoneOff from '@lucide/svelte/icons/phone-off';
import Video from '@lucide/svelte/icons/video';
import VideoOff from '@lucide/svelte/icons/video-off';
import Ellipsis from '@lucide/svelte/icons/ellipsis';
import Package from '@lucide/svelte/icons/package';
import Wallet from '@lucide/svelte/icons/wallet';
import PanelBottom from '@lucide/svelte/icons/panel-bottom';
import LayoutGrid from '@lucide/svelte/icons/layout-grid';
import Maximize from '@lucide/svelte/icons/maximize';
import Maximize2 from '@lucide/svelte/icons/maximize-2';
import Minimize from '@lucide/svelte/icons/minimize';
import Minus from '@lucide/svelte/icons/minus';
import SquareUser from '@lucide/svelte/icons/square-user';
import PanelLeft from '@lucide/svelte/icons/panel-left';
import PanelRight from '@lucide/svelte/icons/panel-right';
import Pencil from '@lucide/svelte/icons/pencil';
import Plus from '@lucide/svelte/icons/plus';
import Search from '@lucide/svelte/icons/search';
import Send from '@lucide/svelte/icons/send';
import Landmark from '@lucide/svelte/icons/landmark';
import Network from '@lucide/svelte/icons/network';
import Link from '@lucide/svelte/icons/link';
import Mail from '@lucide/svelte/icons/mail';
import Palette from '@lucide/svelte/icons/palette';
import Brush from '@lucide/svelte/icons/brush';
import Keyboard from '@lucide/svelte/icons/keyboard';
import ShieldCheck from '@lucide/svelte/icons/shield-check';
import Briefcase from '@lucide/svelte/icons/briefcase';
import Vote from '@lucide/svelte/icons/vote';
import Reply from '@lucide/svelte/icons/reply';
import Forward from '@lucide/svelte/icons/forward';
import Bold from '@lucide/svelte/icons/bold';
import Italic from '@lucide/svelte/icons/italic';
import Underline from '@lucide/svelte/icons/underline';
import Strikethrough from '@lucide/svelte/icons/strikethrough';
import Heading2 from '@lucide/svelte/icons/heading-2';
import List from '@lucide/svelte/icons/list';
import ListOrdered from '@lucide/svelte/icons/list-ordered';
import TextQuote from '@lucide/svelte/icons/text-quote';
import RemoveFormatting from '@lucide/svelte/icons/remove-formatting';
import Undo2 from '@lucide/svelte/icons/undo-2';
import Redo2 from '@lucide/svelte/icons/redo-2';
import Signature from '@lucide/svelte/icons/signature';
import FilePen from '@lucide/svelte/icons/file-pen';
import MapPin from '@lucide/svelte/icons/map-pin';
import Columns2 from '@lucide/svelte/icons/columns-2';
import Upload from '@lucide/svelte/icons/upload';
import Ticket from '@lucide/svelte/icons/ticket';
import Trophy from '@lucide/svelte/icons/trophy';
import Settings from '@lucide/svelte/icons/settings';
import Trash from '@lucide/svelte/icons/trash-2';
import UserRound from '@lucide/svelte/icons/user-round';
import Users from '@lucide/svelte/icons/users';
import X from '@lucide/svelte/icons/x';

export const ICONS = {
  home: House,
  calendar: Calendar,
  holidays: CalendarOff,
  events: CalendarDays,
  eventGroup: Ticket,
  club: Landmark,
  orgChart: Network,
  archive: Archive,
  filter: Funnel,
  tasks: ListChecks,
  files: Folder,
  move: FolderInput,
  inventory: Package,
  finance: Wallet,
  teams: Users,
  notifications: Bell,
  members: BookUser,
  account: UserRound,
  settings: Settings,
  search: Search,
  send: Send,
  mail: Mail,
  appearance: Palette,
  brand: Brush,
  keyboard: Keyboard,
  security: ShieldCheck,
  offices: Briefcase,
  resolutions: Vote,
  reply: Reply,
  forward: Forward,
  draft: FilePen,
  signature: Signature,
  bold: Bold,
  italic: Italic,
  underline: Underline,
  strike: Strikethrough,
  heading: Heading2,
  bulletList: List,
  orderedList: ListOrdered,
  quote: TextQuote,
  clearFormat: RemoveFormatting,
  undo: Undo2,
  redo: Redo2,
  link: Link,
  location: MapPin,
  split: Columns2,
  upload: Upload,
  trophy: Trophy,
  meetings: Gavel,
  commands: Command,
  logout: LogOut,
  menu: Menu,
  more: Ellipsis,
  add: Plus,
  edit: Pencil,
  delete: Trash,
  close: X,
  back: ChevronLeft,
  next: ChevronRight,
  expand: ChevronDown,
  sort: ArrowUpDown,
  check: Check,
  circle: Circle,
  circleCheck: CircleCheck,
  alert: CircleAlert,
  help: CircleHelp,
  info: Info,
  empty: Inbox,
  copy: Copy,
  download: Download,
  document: FileText,
  page: ExternalLink,
  dockCenter: AppWindow,
  dockSide: PanelRight,
  dockBottom: PanelBottom,
  sidebar: PanelLeft,
  activity: History,
  mic: Mic,
  micOff: MicOff,
  camera: Video,
  cameraOff: VideoOff,
  hangUp: PhoneOff,
  minimize: Minus,
  restore: Maximize2,
  fullscreen: Maximize,
  fullscreenExit: Minimize,
  gallery: LayoutGrid,
  speaker: SquareUser,
} as const;

export type IconName = keyof typeof ICONS;
