import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './features/auth/components/ProtectedRoute'
import { LoginPage } from './features/auth/pages/LoginPage'
import { CompaniesPage } from './features/companies/pages/CompaniesPage'
import { CompanyDetailsPage } from './features/companies/pages/CompanyDetailsPage'
import { CompanyFormPage } from './features/companies/pages/CompanyFormPage'
import { ApplicationsPage } from './features/applications/pages/ApplicationsPage'
import { ApplicationDetailsPage } from './features/applications/pages/ApplicationDetailsPage'
import { ApplicationFormPage } from './features/applications/pages/ApplicationFormPage'
import { ContactsPage } from './features/contacts/pages/ContactsPage'
import { ContactDetailsPage } from './features/contacts/pages/ContactDetailsPage'
import { ContactFormPage } from './features/contacts/pages/ContactFormPage'
import { TodayPage } from './features/dashboard/pages/TodayPage'
import { DocumentsPage } from './features/documents/pages/DocumentsPage'
import { SettingsPage } from './features/settings/pages/SettingsPage'
import { AppShell } from './shared/layout/AppShell'
import { EmptyState } from './shared/ui/PageStates'

function NotFoundPage() {
  return (
    <section className="content-card">
      <EmptyState
        title="Page not found"
        message="The address may be mistyped, or the page has moved."
        action={<Link className="button-secondary" to="/">Go to Today</Link>}
      />
    </section>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<TodayPage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="applications/new" element={<ApplicationFormPage />} />
          <Route path="applications/:applicationId" element={<ApplicationDetailsPage />} />
          <Route path="applications/:applicationId/edit" element={<ApplicationFormPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route path="companies/new" element={<CompanyFormPage />} />
          <Route path="companies/:companyId" element={<CompanyDetailsPage />} />
          <Route path="companies/:companyId/edit" element={<CompanyFormPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="contacts/new" element={<ContactFormPage />} />
          <Route path="contacts/:contactId" element={<ContactDetailsPage />} />
          <Route path="contacts/:contactId/edit" element={<ContactFormPage />} />
          <Route path="settings" element={<SettingsPage />} />
          {/* The old address of the settings page */}
          <Route path="account" element={<Navigate to="/settings" replace />} />
          {/* The old address of the password form */}
          <Route path="change-password" element={<Navigate to="/settings" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
