import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BanknoteIcon,
  HourglassIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  ScaleIcon,
  UsersIcon,
  WalletCardsIcon,
} from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { api } from '../api.ts'
import { useLists } from '../queries.ts'
import { ErrorMessage } from './ErrorMessage.tsx'

const MENU = [
  {
    title: 'Manage',
    links: [
      { to: '/', name: 'Overview', icon: LayoutDashboardIcon },
      { to: '/employees', name: 'Employees', icon: UsersIcon },
    ],
  },
  {
    title: 'Pay questions',
    links: [
      { to: '/fair-pay', name: 'Fair pay', icon: ScaleIcon },
      { to: '/cost', name: 'Total cost', icon: WalletCardsIcon },
      { to: '/no-raise', name: 'No raise', icon: HourglassIcon },
    ],
  },
]

/** The menu beside every page. It waits for the lists, which also shows if HR is logged in. */
export function Shell() {
  const lists = useLists()
  if (lists.isPending) {
    return (
      <div className="grid min-h-svh place-items-center">
        <Spinner className="size-6" aria-label="Loading" />
      </div>
    )
  }
  if (lists.error) {
    return (
      <main className="p-6">
        <ErrorMessage error={lists.error} />
      </main>
    )
  }
  return (
    <TooltipProvider>
      {/* Always open on a computer. Otherwise Ctrl+B hides it, with no button to bring it back. */}
      <SidebarProvider open onOpenChange={() => {}}>
        <MainMenu />
        <SidebarInset className="min-w-0">
          <header className="flex h-12 items-center border-b px-4 md:hidden">
            <SidebarTrigger aria-label="Open the menu" />
            <span className="ml-2 font-semibold">ACME salaries</span>
          </header>
          <div className="mx-auto w-full max-w-7xl p-4 pb-16 md:p-8">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}

function MainMenu() {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear()
      navigate('/login')
    },
  })

  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 p-2">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <BanknoteIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold">ACME salaries</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main menu">
          {MENU.map(({ title, links }) => (
            <SidebarGroup key={title}>
              <SidebarGroupLabel className="text-muted-foreground">{title}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {links.map(({ to, name, icon: Icon }) => {
                    const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
                    return (
                      <SidebarMenuItem key={to}>
                        <SidebarMenuButton asChild isActive={active} size="lg" className="h-10">
                          <Link
                            to={to}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setOpenMobile(false)}
                          >
                            <Icon aria-hidden="true" />
                            <span>{name}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <ErrorMessage error={logout.error} />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="h-10 text-sm"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOutIcon aria-hidden="true" />
              <span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
