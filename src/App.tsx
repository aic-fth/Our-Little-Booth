import { christmas } from './components/Christmas'
import { Analytics } from '@vercel/analytics/react'
import { BoothPage } from './pages/BoothPage'
import { useState } from 'react'
import { InvitePage } from './invitations/InvitePage'
import { createBrowserRouter, RouterProvider, Route, Routes } from 'react-router'
import { PageLayout } from './components/PageLayout'
import { HomePage } from './pages/HomePage'
import { PreviewPage } from './pages/PreviewPage'

function Site() {
  const [issue, setIssue] = useState(christmas ? 1 : 0)
  return (
      <PageLayout>
        <Routes>
          <Route path="/" element={<HomePage issue={issue} setIssue={setIssue} />} />
          <Route path="/invite" element={<InvitePage />} />
          <Route path="/booth/:step?" element={<BoothPage />} />
          <Route path="/memories" element={<PreviewPage page="memories" />} />
          <Route path="/privacy" element={<PreviewPage page="privacy" />} />
          <Route path="*" element={<PreviewPage page="missing" />} />
        </Routes>
      </PageLayout>
  )
}

const router = createBrowserRouter([{ path: '*', Component: Site }])

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Analytics />
    </>
  )
}
