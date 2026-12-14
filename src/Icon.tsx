import type { IconProps } from "@solar-icons/react/lib/types";
import type { ComponentType } from "react";
import { AddIcon } from "@solar-icons/react/linear/add";
import { AltArrowDownIcon } from "@solar-icons/react/linear/alt-arrow-down";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { ArrowLeftIcon } from "@solar-icons/react/linear/arrow-left";
import { ArrowRightIcon } from "@solar-icons/react/linear/arrow-right";
import { BellIcon } from "@solar-icons/react/linear/bell";
import { BookIcon } from "@solar-icons/react/linear/book";
import { BookmarkIcon } from "@solar-icons/react/linear/bookmark";
import { BuildingsIcon } from "@solar-icons/react/linear/buildings";
import { CalendarIcon } from "@solar-icons/react/linear/calendar";
import { ChartIcon } from "@solar-icons/react/linear/chart";
import { ChatRoundCallIcon } from "@solar-icons/react/linear/chat-round-call";
import { CheckIcon } from "@solar-icons/react/linear/check";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { CloseIcon } from "@solar-icons/react/linear/close";
import { CompassIcon } from "@solar-icons/react/linear/compass";
import { ConfettiMinimalisticIcon } from "@solar-icons/react/linear/confetti-minimalistic";
import { DiplomaIcon } from "@solar-icons/react/linear/diploma";
import { ForkKnifeIcon } from "@solar-icons/react/linear/fork-knife";
import { HandHeartIcon } from "@solar-icons/react/linear/hand-heart";
import { HeartIcon } from "@solar-icons/react/linear/heart";
import { HomeIcon } from "@solar-icons/react/linear/home";
import { ListIcon } from "@solar-icons/react/linear/list";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { MapIcon } from "@solar-icons/react/linear/map";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { PenIcon } from "@solar-icons/react/linear/pen";
import { MusicNoteIcon } from "@solar-icons/react/linear/music-note";
import { RunningIcon } from "@solar-icons/react/linear/running";
import { SettingsIcon } from "@solar-icons/react/linear/settings";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { ShopIcon } from "@solar-icons/react/linear/shop";
import { SquareShareLineIcon } from "@solar-icons/react/linear/square-share-line";
import { StarsMinimalisticIcon } from "@solar-icons/react/linear/stars-minimalistic";
import { TuningIcon } from "@solar-icons/react/linear/tuning";
import { UploadIcon } from "@solar-icons/react/linear/upload";
import { UserIcon } from "@solar-icons/react/linear/user";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { BookIcon as BookBoldIcon } from "@solar-icons/react/bold/book";
import { BuildingsIcon as BuildingsBoldIcon } from "@solar-icons/react/bold/buildings";
import { ConfettiMinimalisticIcon as ConfettiMinimalisticBoldIcon } from "@solar-icons/react/bold/confetti-minimalistic";
import { DiplomaIcon as DiplomaBoldIcon } from "@solar-icons/react/bold/diploma";
import { ForkKnifeIcon as ForkKnifeBoldIcon } from "@solar-icons/react/bold/fork-knife";
import { HandHeartIcon as HandHeartBoldIcon } from "@solar-icons/react/bold/hand-heart";
import { HeartIcon as HeartBoldIcon } from "@solar-icons/react/bold/heart";
import { MusicNoteIcon as MusicNoteBoldIcon } from "@solar-icons/react/bold/music-note";
import { RunningIcon as RunningBoldIcon } from "@solar-icons/react/bold/running";
import { ShopIcon as ShopBoldIcon } from "@solar-icons/react/bold/shop";
import { StarsMinimalisticIcon as StarsMinimalisticBoldIcon } from "@solar-icons/react/bold/stars-minimalistic";
import { TicketIcon as TicketBoldIcon } from "@solar-icons/react/bold/ticket";
import { UsersGroupRoundedIcon as UsersGroupRoundedBoldIcon } from "@solar-icons/react/bold/users-group-rounded";
import { HomeIcon as HomeBoldIcon } from "@solar-icons/react/bold/home";
import { CompassIcon as CompassBoldIcon } from "@solar-icons/react/bold/compass";
import { AddIcon as AddBoldIcon } from "@solar-icons/react/bold/add";
import { UserIcon as UserBoldIcon } from "@solar-icons/react/bold/user";
import { TicketIcon } from "@solar-icons/react/linear/ticket";

const categoryBoldIcons = {
  music: MusicNoteBoldIcon,
  sparkles: StarsMinimalisticBoldIcon,
  activity: RunningBoldIcon,
  book: BookBoldIcon,
  users: UsersGroupRoundedBoldIcon,
  utensils: ForkKnifeBoldIcon,
  store: ShopBoldIcon,
  building: BuildingsBoldIcon,
  heart: HeartBoldIcon,
  tent: ConfettiMinimalisticBoldIcon,
  graduation: DiplomaBoldIcon,
  hand: HandHeartBoldIcon,
} satisfies Record<string, ComponentType<IconProps>>;

const extraBoldIcons = {
  ticket: TicketBoldIcon,
  home: HomeBoldIcon,
  compass: CompassBoldIcon,
  plus: AddBoldIcon,
  user: UserBoldIcon,
} satisfies Record<string, ComponentType<IconProps>>;

const solarIcons = {
  search: MagnifierIcon,
  sliders: TuningIcon,
  user: UserIcon,
  home: HomeIcon,
  compass: CompassIcon,
  plus: AddIcon,
  calendar: CalendarIcon,
  pin: MapPointIcon,
  clock: ClockCircleIcon,
  heart: HeartIcon,
  bookmark: BookmarkIcon,
  share: ShareIcon,
  shareUp: SquareShareLineIcon,
  chevron: AltArrowRightIcon,
  chevronDown: AltArrowDownIcon,
  arrowLeft: ArrowLeftIcon,
  arrow: ArrowRightIcon,
  whatsapp: ChatRoundCallIcon,
  grid: WidgetIcon,
  list: ListIcon,
  map: MapIcon,
  bell: BellIcon,
  close: CloseIcon,
  check: CheckIcon,
  upload: UploadIcon,
  pen: PenIcon,
  chart: ChartIcon,
  building: BuildingsIcon,
  music: MusicNoteIcon,
  activity: RunningIcon,
  book: BookIcon,
  users: UsersGroupRoundedIcon,
  utensils: ForkKnifeIcon,
  store: ShopIcon,
  sparkles: StarsMinimalisticIcon,
  tent: ConfettiMinimalisticIcon,
  graduation: DiplomaIcon,
  hand: HandHeartIcon,
  settings: SettingsIcon,
  ticket: TicketIcon,
} satisfies Record<string, ComponentType<IconProps>>;

export type IconName = keyof typeof solarIcons;

export function Icon({
  name,
  size = 20,
  className = "",
  weight = "linear",
  strokeWidth = 1.8,
}: {
  name: string;
  size?: number;
  className?: string;
  weight?: "linear" | "bold";
  strokeWidth?: number;
}) {
  const boldIcon =
    weight === "bold"
      ? categoryBoldIcons[name as IconName] ?? extraBoldIcons[name as IconName]
      : undefined;
  const SolarIcon =
    boldIcon ?? solarIcons[name as IconName] ?? StarsMinimalisticIcon;
  const shared = { size, className, color: "currentColor", "aria-hidden": true as const };

  if (weight === "bold" && boldIcon) {
    return <SolarIcon {...shared} />;
  }

  return <SolarIcon {...shared} strokeWidth={strokeWidth} />;
}