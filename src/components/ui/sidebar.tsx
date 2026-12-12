import * as React from 'react'
import { cn } from 'cn'

function Sidebar({
  className,
  ...props
}: React.ComponentProps<'aside'>) {
  return (
    <aside
      data-slot="sidebar"
      className={cn(
        'flex w-full shrink-0 flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:h-full lg:min-h-0 lg:w-64 lg:border-b-0 lg:border-r',
        className,
      )}
      {...props}
    />
  )
}

function SidebarHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn('flex items-center px-6 py-5', className)}
      {...props}
    />
  )
}

function SidebarContent({
  className,
  ...props
}: React.ComponentProps<'nav'>) {
  return (
    <nav
      data-slot="sidebar-content"
      className={cn('flex flex-1 flex-col gap-2 px-3 py-4', className)}
      {...props}
    />
  )
}

function SidebarFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn('border-t border-sidebar-border p-3', className)}
      {...props}
    />
  )
}

function SidebarMenu({
  className,
  ...props
}: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn('flex flex-col gap-1', className)}
      {...props}
    />
  )
}

function SidebarMenuItem({
  className,
  ...props
}: React.ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn('relative', className)}
      {...props}
    />
  )
}

function SidebarMenuButton({
  active = false,
  className,
  asChild = false,
  ...props
}: React.ComponentProps<'a'> & { active?: boolean; asChild?: boolean }) {
  if (asChild) {
    return (
      <span
        data-slot="sidebar-menu-button"
        data-active={active}
        className={cn(
          'flex h-10 w-full items-center rounded-lg text-sm font-medium text-sidebar-foreground/70 outline-none transition-colors focus-within:ring-3 focus-within:ring-sidebar-ring/50 [&>a]:flex [&>a]:h-full [&>a]:w-full [&>a]:items-center [&>a]:px-3 [&>a]:text-inherit [&>a]:outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground',
          className,
        )}
      >
        {props.children}
      </span>
    )
  }

  return (
    <a
      data-slot="sidebar-menu-button"
      data-active={active}
      className={cn(
        'flex h-10 w-full items-center rounded-lg px-3 text-sm font-medium text-sidebar-foreground/70 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring/50 data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground',
        className,
      )}
      {...props}
    />
  )
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
}
