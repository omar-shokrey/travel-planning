import { ConsoleFrame } from '../_components/console-frame';

export default function AirlineLayout({ children }: LayoutProps<'/airline'>) {
  return <ConsoleFrame role="airline_moderator">{children}</ConsoleFrame>;
}
