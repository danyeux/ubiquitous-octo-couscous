import type { ComponentProps } from 'react';
import {
  CaretRight,
  DotsSix,
  DotsSixVertical,
  List,
  SidebarSimple,
} from '@phosphor-icons/react';

type IconProps = ComponentProps<typeof List>;

export function Bars(props: IconProps) {
  return <List {...props} />;
}

export function ChevronRight(props: IconProps) {
  return <CaretRight {...props} />;
}

export function Grip(props: IconProps) {
  return <DotsSixVertical {...props} />;
}

export function GripHorizontal(props: IconProps) {
  return <DotsSix {...props} />;
}

export function LayoutSideContentLeft({ style, ...props }: IconProps) {
  return <SidebarSimple {...props} style={{ ...style, transform: 'scaleX(-1)' }} />;
}

export function LayoutSideContentRight(props: IconProps) {
  return <SidebarSimple {...props} />;
}
