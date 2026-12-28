import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import prisma from '@/lib/prisma'
import { MainLayout } from '@/components/layout/mainlayout'
import { normalizeDepartmentName } from '@/lib/department-normalization'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'

export default async function SimpleRequisitionLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  if (!userId) {
    redirect('/')
  }

  const user = await prisma.user.findUnique({
    where: { clerkUserId: userId },
    select: {
      id: true,
      userDepartments: {
        select: {
          department: {
            select: { name: true },
          },
        },
      },
    },
  })

  if (!user || user.userDepartments.length === 0) {
    redirect('/onboarding')
  }

  const departmentNames = new Set(
    user.userDepartments
      .map((row) => normalizeDepartmentName(row.department.name))
      .filter((name): name is string => Boolean(name)),
  )

  if (departmentNames.has('ADMIN')) {
    return <MainLayout role="Admin">{children}</MainLayout>
  }

  if (departmentNames.has('BOQ')) {
    return <MainLayout role="BOQ Department">{children}</MainLayout>
  }

  if (departmentNames.has('SR_CRM')) {
    return <MainLayout role="Senior CRM">{children}</MainLayout>
  }

  if (departmentNames.has('PROJECT_COORDINATOR')) {
    return <MainLayout role="Project Coordinator">{children}</MainLayout>
  }

  redirect('/crm')
}
