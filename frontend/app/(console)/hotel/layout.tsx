import { ConsoleFrame } from '../_components/console-frame';

export default function HotelLayout({ children }: LayoutProps<'/hotel'>) {
  return <ConsoleFrame role="hotel_moderator">{children}</ConsoleFrame>;
}
