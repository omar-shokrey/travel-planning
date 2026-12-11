import { ConsoleFrame } from '../_components/console-frame';

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return <ConsoleFrame role="admin">{children}</ConsoleFrame>;
}
