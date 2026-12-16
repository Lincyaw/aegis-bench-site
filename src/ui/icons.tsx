import type { ReactNode, SVGAttributes } from 'react';

/*
 * The site's line icons: 16px drawings with a 1.4 stroke in the text colour. A small control scales them down with
 * its stylesheet, which scales the stroke with them. The arrows nudge their way and the pictures with a right way up
 * keep it when an icon button turns its icon on hover (see controls.module.css).
 */

export function Icon({ children, ...attributes }: { children: ReactNode } & SVGAttributes<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...attributes}>
      {children}
    </svg>
  );
}

/** A chevron for stepping back or forth; in an icon button it nudges its way on hover instead of turning. */
export function ArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return <Icon data-direction={direction}><path d={direction === 'left' ? 'M10 3.5 5.5 8l4.5 4.5' : 'M6 3.5 10.5 8 6 12.5'} /></Icon>;
}

/** An arrow with a shaft, which a link or a button that leads on ends with; it moves right when the link is hovered. */
export function GoArrowIcon() {
  return <Icon><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></Icon>;
}

/** A window with a column down its left, for folding the sidebar into its icons and opening it again. */
export function SidebarIcon() {
  return (
    <Icon>
      <rect x="2" y="2.75" width="12" height="10.5" rx="1.75" />
      <path d="M6 2.75v10.5" />
    </Icon>
  );
}

export function ChevronIcon() {
  return <Icon><path d="M3.5 6 8 10.5 12.5 6" /></Icon>;
}

export function CheckIcon() {
  return <Icon><path d="M3.5 8.5 6.5 11.5 12.5 4.5" pathLength="1" /></Icon>;
}

export function ThemeIcon() {
  return (
    <Icon>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
    </Icon>
  );
}

export function MenuIcon() {
  return <Icon><path d="M2 4h12M2 8h12M2 12h12" /></Icon>;
}

export function SearchIcon() {
  return <Icon><circle cx="7" cy="7" r="4.75" /><path d="m10.5 10.5 3 3" /></Icon>;
}

export function CopyIcon() {
  return <Icon><rect x="6" y="6" width="8" height="8" rx="1.5" /><path d="M10 6V4.5A1.5 1.5 0 0 0 8.5 3h-4A1.5 1.5 0 0 0 3 4.5v4A1.5 1.5 0 0 0 4.5 10H6" /></Icon>;
}

/** A cross, for closing or taking something out. */
export function CloseIcon() {
  return <Icon><path d="m4 4 8 8M12 4 4 12" /></Icon>;
}

/** A plus, for adding or making larger; in an icon button it keeps upright on hover. */
export function PlusIcon() {
  return <Icon data-upright><path d="M8 3.5v9M3.5 8h9" /></Icon>;
}

/** A minus, for taking away or making smaller; in an icon button it keeps upright on hover. */
export function MinusIcon() {
  return <Icon data-upright><path d="M3.5 8h9" /></Icon>;
}

/** A pencil, for something changed in place; in an icon button it keeps upright on hover. */
export function EditIcon() {
  return <Icon data-upright><path d="M10.75 2.75a1.77 1.77 0 0 1 2.5 2.5L5.5 13l-3 .5.5-3z" /></Icon>;
}

/** An arrow with a shaft along an edge between two things, pointing the way the edge runs; in an icon button it nudges its way on hover. */
export function EdgeArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return <Icon data-direction={direction}><path d={direction === 'left' ? 'M13.5 8h-11M7 3.5 2.5 8 7 12.5' : 'M2.5 8h11M9 3.5 13.5 8 9 12.5'} /></Icon>;
}

/** An arrow up and out, for a link to another page; in an icon button it nudges its way on hover. */
export function LinkArrowIcon() {
  return <Icon data-direction="up-right"><path d="M5.5 3.5h7v7M12.5 3.5l-9 9" /></Icon>;
}

/** A page with a folded corner, for a record's files; in an icon button it keeps upright on hover. */
export function FileIcon() {
  return <Icon data-upright><path d="M4 2h5l3 3v9H4zM9 2v3h3" /></Icon>;
}

/** Four corners pointing out, to fill the screen, or in, to leave it; in an icon button they keep upright on hover. */
export function FullscreenIcon({ leave }: { leave: boolean }) {
  return <Icon data-upright><path d={leave ? 'M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4' : 'M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4'} /></Icon>;
}

/** Two arrows pointing out, to widen a panel over the room beside it, or in, to bring it back; in an icon button they keep upright on hover. */
export function MaximizeIcon({ direction }: { direction: 'out' | 'in' }) {
  return <Icon data-upright><path d={direction === 'out' ? 'M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9' : 'M9 3v4h4M13.5 2.5 9 7M7 13V9H3M2.5 13.5 7 9'} /></Icon>;
}

/** A triangle pointing forward, to play; in an icon button it nudges the way it points on hover. */
export function PlayIcon() {
  return <Icon data-direction="right"><path d="M5 3.5v9l7.5-4.5z" /></Icon>;
}

/** Two bars, to pause; in an icon button they keep upright on hover. */
export function PauseIcon() {
  return <Icon data-upright><path d="M5.5 3.5v9M10.5 3.5v9" /></Icon>;
}

/** A plus or a minus, for making something larger or smaller; in an icon button it keeps upright on hover. */
export function ZoomIcon({ direction }: { direction: 'in' | 'out' }) {
  return direction === 'in' ? <PlusIcon /> : <MinusIcon />;
}

/** A square inside four corners, for fitting a drawing to the room it has; in an icon button it keeps upright on hover. */
export function FitIcon() {
  return (
    <Icon data-upright>
      <path d="M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5" />
      <rect x="5.5" y="5.5" width="5" height="5" rx=".75" />
    </Icon>
  );
}

/** A head with its contents indented under it, for a tree laid out as `tree` prints it. */
export function TreeIcon() {
  return <Icon data-upright><path d="M2.5 3h5M4.5 3v9.5M4.5 7.5h3M4.5 12.5h3M9.5 7.5h4M9.5 12.5h4" /></Icon>;
}

/** A head with a column under it and a second head to its right, for a tree laid out as a tower. */
export function TowerIcon() {
  return <Icon data-upright><path d="M2.5 3h4M4.5 3v3h7M4.5 6v1.5M11.5 6v1.5M3 9.5h3M3 12.5h3M10 9.5h3M10 12.5h3" /></Icon>;
}

/** A circle around an i, for the small mark that explains what stands next to it. */
export function InfoIcon() {
  return <Icon><circle cx="8" cy="8" r="6.25" /><path d="M8 7.25v3.5M8 5v.1" /></Icon>;
}

/** Two marks, each with a line beside it, for the legend that says what a part's marks mean; in an icon button it keeps upright on hover. */
export function LegendIcon() {
  return (
    <Icon data-upright>
      <rect x="2.25" y="2.75" width="3.5" height="3.5" rx=".75" />
      <circle cx="4" cy="11.5" r="1.75" />
      <path d="M8.25 4.5h5.5M8.25 11.5h5.5" />
    </Icon>
  );
}

/** A circle with its left half filled, for a result that holds for some of its parts and not for the others. */
export function PartialIcon() {
  return <Icon><circle cx="8" cy="8" r="5.25" /><path d="M8 2.75a5.25 5.25 0 0 0 0 10.5z" fill="currentColor" stroke="none" /></Icon>;
}

/** A filled disc with a check or an exclamation in the page colour, for a verdict rather than a result. */
export function VerdictIcon({ qualified }: { qualified: boolean }) {
  return (
    <Icon>
      <circle cx="8" cy="8" r="6.5" fill="currentColor" stroke="none" />
      {qualified
        ? <path d="M5 8.25 7 10.25 11 5.75" stroke="var(--bg-page)" />
        : <path d="M8 4.75v3.75M8 11v.1" stroke="var(--bg-page)" strokeWidth="1.6" />}
    </Icon>
  );
}

/** An eye, for what someone can see, such as the traffic the agent is shown. */
export function EyeIcon() {
  return <Icon><path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8z" /><circle cx="8" cy="8" r="2" /></Icon>;
}

/** A grid of cells, for showing items as a table. */
export function TableIcon() {
  return <Icon data-upright><rect x="2.25" y="3" width="11.5" height="10" rx="1.25" /><path d="M2.25 6.5h11.5M2.25 9.75h11.5M6.5 6.5V13" /></Icon>;
}

/** Three linked nodes, for showing items as a graph. */
export function GraphIcon() {
  return <Icon data-upright><circle cx="3.75" cy="8" r="1.75" /><circle cx="12.25" cy="4" r="1.75" /><circle cx="12.25" cy="12" r="1.75" /><path d="M5.5 8h2.25M7.75 4v8M7.75 4h2.75M7.75 12h2.75" /></Icon>;
}

/** Three dots in a row, for what is folded out of view and opens a level at a time. */
export function MoreIcon() {
  return <Icon><path d="M3.5 8h.01M8 8h.01M12.5 8h.01" strokeWidth="2.2" /></Icon>;
}

/** A page of lines, for a document read as one long page. */
export function ArticleIcon() {
  return <Icon data-upright><rect x="3.25" y="2" width="9.5" height="12" rx="1.25" /><path d="M5.75 5.25h4.5M5.75 8h4.5M5.75 10.75h2.75" /></Icon>;
}

/** A screen on a stand, for a document shown a slide at a time. */
export function SlidesIcon() {
  return <Icon data-upright><rect x="1.75" y="2.75" width="12.5" height="8" rx="1.25" /><path d="M8 10.75v2.5M5.5 13.25h5" /></Icon>;
}

/** A prompt in a frame, for a terminal where commands and their output are shown as printed. */
export function TerminalIcon() {
  return <Icon data-upright><rect x="2" y="3" width="12" height="10" rx="1.75" /><path d="M4.75 6.25 6.75 8l-2 1.75M8.5 10h2.75" /></Icon>;
}

/** Lines each led by a mark, for the entries a service wrote. */
export function LogsIcon() {
  return <Icon><path d="M2.75 4h.01M5.5 4h7.75M2.75 8h.01M5.5 8h7.75M2.75 12h.01M5.5 12h5" /></Icon>;
}

/** A rising line over an axis, for the series a service reported. */
export function MetricsIcon() {
  return <Icon data-upright><path d="M2.5 13.5h11M3 10.75l3-3.5 2.5 2 4.5-5.5" /></Icon>;
}

/** Bars nested each in the next, for the spans of a call chain. */
export function TraceIcon() {
  return <Icon><path d="M2.5 3.5h6M4.5 6.5h6M6.5 9.5h7M4.5 12.5h3" /></Icon>;
}

/** A tick in a frame, for a test that passed. */
export function TestsIcon() {
  return <Icon data-upright><rect x="2.25" y="2.25" width="11.5" height="11.5" rx="1.75" /><path d="M5 8.25l2 2 4-4.5" /></Icon>;
}

/** Numbered lines, for the steps of a trajectory. */
export function StepListIcon() {
  return <Icon><path d="M3 4.5h10M3 8h10M3 11.5h6" /><circle cx="12.25" cy="11.5" r="1.25" /></Icon>;
}

/** A coin, for the tokens a run spent. */
export function TokensIcon() {
  return <Icon><circle cx="8" cy="8" r="5.75" /><path d="M8 4.75v6.5M5.75 6.75h4.5M5.75 9.25h4.5" /></Icon>;
}

/** A clock face, for elapsed time. */
export function ClockIcon() {
  return <Icon><circle cx="8" cy="8" r="6" /><path d="M8 4.75V8l2.25 1.5" /></Icon>;
}

/** A coin with a sign, for the cost of a run. */
export function CostIcon() {
  return <Icon><circle cx="8" cy="8" r="6" /><path d="M10 5.75H7.25a1.25 1.25 0 0 0 0 2.5h1.5a1.25 1.25 0 0 1 0 2.5H6M8 4.25v1.5M8 10.75v1.5" /></Icon>;
}

/** A flag on a pole, for a moment of the run worth stopping at. */
export function MilestoneIcon() {
  return <Icon data-upright><path d="M3.5 14V2.5M3.5 3h8l-1.75 3 1.75 3h-8" /></Icon>;
}

/** A target, for what the task asked for. */
export function ObjectiveIcon() {
  return <Icon><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3" /><circle cx="8" cy="8" r=".5" fill="currentColor" /></Icon>;
}

/** A wrench, for a tool the agent called. */
export function ToolIcon() {
  return <Icon><path d="M10.25 2.25a3.25 3.25 0 0 0-3.1 4.25L2.5 11.15a1.6 1.6 0 0 0 2.35 2.35L9.5 8.85a3.25 3.25 0 0 0 4.25-3.1l-1.9 1.9-1.95-.55-.55-1.95z" /></Icon>;
}

/** Angle brackets, for a call shown as the trajectory records it. */
export function RawIcon() {
  return <Icon><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" /></Icon>;
}

/** Ticked lines, for the agent's plan. */
export function PlanIcon() {
  return <Icon><path d="m2.5 4.5 1 1 2-2M7.5 4.5h6M2.5 11l1 1 2-2M7.5 11h6" /></Icon>;
}

/** A frame within a frame, for an agent that handed its work to others. */
export function SubagentIcon() {
  return <Icon data-upright><rect x="2" y="2.5" width="12" height="11" rx="1.75" /><rect x="6" y="6.5" width="6" height="5" rx="1" /></Icon>;
}

/** An arrow turning back on itself, for a service restarted. */
export function RestartIcon() {
  return <Icon><path d="M13 8a5 5 0 1 1-1.46-3.54M13.25 2.75v2.5h-2.5" /></Icon>;
}

/** A page with a plus, for a file the run added. */
export function NewFileIcon() {
  return <Icon data-upright><path d="M4 2h5l3 3v9H4zM9 2v3h3M8 7.5v4M6 9.5h4" /></Icon>;
}

/** An arrow from one thing to another, for a file the run renamed. */
export function RenameIcon() {
  return <Icon><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></Icon>;
}
