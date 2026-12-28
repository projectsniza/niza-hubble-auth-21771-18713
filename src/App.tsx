import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner, toast } from "@/components/ui/sonner";
import { listenForLoadFailures } from "@/lib/loadFailureNotice";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { OrgBranchProvider } from "./contexts/OrgBranchContext";
import { DueFollowUpsProvider } from "./contexts/DueFollowUpsContext";
import { ActionItemsProvider } from "./contexts/ActionItemsContext";
import { NizaLoaderFullPage } from "@/components/ui/niza-loader";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import AiAssistantSidebar from "@/components/ai/AiAssistantSidebar";

// Lazy load all route components for better initial bundle size
const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Home = lazy(() => import("./pages/dashboard/Home"));
const Overview = lazy(() => import("./pages/dashboard/Overview"));
const Employees = lazy(() => import("./pages/dashboard/Employees"));
const EmployeeProfile = lazy(() => import("./pages/dashboard/EmployeeProfile"));
const MyProfile = lazy(() => import("./pages/dashboard/MyProfile"));
const Onboarding = lazy(() => import("./pages/dashboard/Onboarding"));
const Documents = lazy(() => import("./pages/dashboard/Documents"));
const DocumentsPasswordGate = lazy(() => import("./components/documents/DocumentsPasswordGate"));
const SubmitDocuments = lazy(() => import("./pages/dashboard/SubmitDocuments"));
const DocumentsTodo = lazy(() => import("./pages/dashboard/DocumentsTodo"));
const Attendance = lazy(() => import("./pages/dashboard/Attendance"));
const Scheduling = lazy(() => import("./pages/dashboard/Scheduling"));
const ClockIns = lazy(() => import("./pages/dashboard/ClockIns"));
const Payroll = lazy(() => import("./pages/dashboard/Payroll"));
const Performance = lazy(() => import("./pages/dashboard/Performance"));
const DailyReports = lazy(() => import("./pages/dashboard/DailyReports"));
const Events = lazy(() => import("./pages/dashboard/Events"));
const ELearning = lazy(() => import("./pages/dashboard/ELearning"));
const NizaSafe = lazy(() => import("./pages/NizaSafe"));
const NizaSafeHome = lazy(() => import("./pages/niza-safe/Home"));
const RiskManagement = lazy(() => import("./pages/niza-safe/RiskManagement"));
const IncidentManagement = lazy(() => import("./pages/niza-safe/IncidentManagement"));
const SafeDocuments = lazy(() => import("./pages/niza-safe/SafeDocuments"));
const SafeEmployees = lazy(() => import("./pages/niza-safe/SafeEmployees"));
const Tasks = lazy(() => import("./pages/niza-safe/Tasks"));
const NizaFinance = lazy(() => import("./pages/NizaFinance"));
const NizaELearning = lazy(() => import("./pages/NizaELearning"));
const ELearningHome = lazy(() => import("./pages/niza-elearning/Home"));
const CourseLibrary = lazy(() => import("./pages/niza-elearning/CourseLibrary"));
const MyCourses = lazy(() => import("./pages/niza-elearning/MyCourses"));
const CourseBuilder = lazy(() => import("./pages/niza-elearning/CourseBuilder"));
const CourseViewer = lazy(() => import("./pages/niza-elearning/CourseViewer"));
const AssignedCourses = lazy(() => import("./pages/niza-elearning/AssignedCourses"));
const ELCertificates = lazy(() => import("./pages/niza-elearning/Certificates"));
const ELAssessments = lazy(() => import("./pages/niza-elearning/Assessments"));
const LearningAnalytics = lazy(() => import("./pages/niza-elearning/LearningAnalytics"));
const ELSettings = lazy(() => import("./pages/niza-elearning/LearningSettings"));
const NizaTemplates = lazy(() => import("./pages/NizaTemplates"));
const TemplatesHome = lazy(() => import("./pages/niza-templates/Home"));
const IDCards = lazy(() => import("./pages/niza-templates/IDCards"));
const BusinessCards = lazy(() => import("./pages/niza-templates/BusinessCards"));
const Invoices = lazy(() => import("./pages/niza-templates/Invoices"));
const Letterhead = lazy(() => import("./pages/niza-templates/Letterhead"));
const GiftCards = lazy(() => import("./pages/niza-templates/GiftCards"));
const EmailSignature = lazy(() => import("./pages/niza-templates/EmailSignature"));
const BrandSettings = lazy(() => import("./pages/niza-templates/BrandSettings"));
const SharedTemplatesPage = lazy(() => import("./pages/niza-templates/SharedTemplates"));
const StoreHRTemplatesPage = lazy(() => import("./pages/niza-templates/StoreHRTemplates"));
const DashboardTemplates = lazy(() => import("./pages/dashboard/Templates"));
const Settings = lazy(() => import("./pages/dashboard/Settings"));
const AppWorkflows = lazy(() => import("./pages/dashboard/AppWorkflows"));
const Maintenance = lazy(() => import("./pages/dashboard/Maintenance"));
const AddEmployee = lazy(() => import("./pages/dashboard/AddEmployee"));
const UKCompliance = lazy(() => import("./pages/dashboard/UKCompliance"));
const SafetyTasks = lazy(() => import("./pages/dashboard/SafetyTasks"));
const Messages = lazy(() => import("./pages/dashboard/Messages"));
const StoreTemplates = lazy(() => import("./pages/dashboard/StoreTemplates"));
const Lottery = lazy(() => import("./pages/dashboard/Lottery"));
const Reminders = lazy(() => import("./pages/dashboard/Reminders"));
const Notifications = lazy(() => import("./pages/dashboard/Notifications"));
const DriveOffs = lazy(() => import("./pages/dashboard/DriveOffs"));
const CustomerAccounts = lazy(() => import("./pages/dashboard/CustomerAccounts"));
const DailySummary = lazy(() => import("./pages/dashboard/DailySummary"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));
const NizaAnalysis = lazy(() => import("./pages/NizaAnalysis"));
const NizaFuel = lazy(() => import("./pages/NizaFuel"));
const FuelStations = lazy(() => import("./pages/niza-fuel/Stations"));
const FuelDataStatus = lazy(() => import("./pages/niza-fuel/DataStatus"));
const NizaAnalysisHome = lazy(() => import("./pages/niza-analysis/Home"));
const DailySalesAdmin = lazy(() => import("./pages/niza-analysis/DailySalesAdmin"));
const XeroExport = lazy(() => import("./pages/niza-analysis/XeroExport"));
const BranchFormats = lazy(() => import("./pages/niza-analysis/BranchFormats"));
const CategoryAlerts = lazy(() => import("./pages/niza-analysis/CategoryAlerts"));
const EmailAgents = lazy(() => import("./pages/niza-analysis/EmailAgents"));
const AnalysisSettings = lazy(() => import("./pages/niza-analysis/AnalysisSettings"));
const SupplierLedger = lazy(() => import("./pages/niza-analysis/SupplierLedger"));
const VarianceDashboard = lazy(() => import("./pages/niza-analysis/VarianceDashboard"));
const CategoryMappings = lazy(() => import("./pages/niza-analysis/CategoryMappings"));
const BranchPerformance = lazy(() => import("./pages/niza-analysis/BranchPerformance"));
const DataFlowchart = lazy(() => import("./pages/niza-analysis/DataFlowchart"));
const LivePreview = lazy(() => import("./pages/niza-analysis/LivePreview"));
const UploadedFiles = lazy(() => import("./pages/niza-analysis/UploadedFiles"));
const Formulas = lazy(() => import("./pages/niza-analysis/Formulas"));
const DailySalesUpload = lazy(() => import("./pages/dashboard/DailySalesUpload"));
const Visualization = lazy(() => import("./pages/dashboard/Visualization"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

listenForLoadFailures(message => toast.warning(message, { id: 'load-failed', duration: 10000 }));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (previously cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
      <AuthProvider>
        <OrgBranchProvider>
          <DueFollowUpsProvider>
            <ActionItemsProvider>
              <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <Suspense fallback={<NizaLoaderFullPage />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/login" element={<Login />} />
                <Route path="/dashboard" element={<Dashboard />}>
                  <Route index element={<Home />} />
                  <Route path="overview" element={<Overview />} />
                  <Route path="visualization" element={<Visualization />} />
                  <Route path="employees" element={<Employees />} />
                  <Route path="employees/:id" element={<EmployeeProfile />} />
                  <Route path="my-profile" element={<MyProfile />} />
                  <Route path="onboarding" element={<Onboarding />} />
                  <Route path="onboarding/:id" element={<AddEmployee />} />
                  <Route path="add-employee" element={<AddEmployee />} />
                  <Route path="documents" element={<DocumentsPasswordGate><Documents /></DocumentsPasswordGate>} />
                  <Route path="documents/submit" element={<SubmitDocuments />} />
                  <Route path="documents/todo" element={<DocumentsTodo />} />
                  <Route path="attendance" element={<Attendance />} />
                  <Route path="scheduling" element={<Scheduling />} />
                  <Route path="clock-ins" element={<ClockIns />} />
                  <Route path="payroll" element={<Payroll />} />
                  <Route path="performance" element={<Performance />} />
                  <Route path="daily-reports" element={<DailyReports />} />
                  <Route path="events" element={<Events />} />
                  <Route path="elearning" element={<ELearning />} />
                  <Route path="templates" element={<DashboardTemplates />} />
                  <Route path="app-workflows" element={<AppWorkflows />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="maintenance" element={<Maintenance />} />
                  <Route path="uk-compliance" element={<UKCompliance />} />
                  <Route path="safety-tasks" element={<SafetyTasks />} />
                  <Route path="messages" element={<Messages />} />
                  <Route path="store-templates" element={<StoreTemplates />} />
                  <Route path="lottery" element={<Lottery />} />
                  <Route path="reminders" element={<Reminders />} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="drive-offs" element={<DriveOffs />} />
                  <Route path="customer-accounts" element={<CustomerAccounts />} />
                  <Route path="daily-summary" element={<DailySummary />} />
                  <Route path="daily-sales-upload" element={<DailySalesUpload />} />
                </Route>
                <Route path="/niza-safe" element={<NizaSafe />}>
                  <Route index element={<NizaSafeHome />} />
                  <Route path="risk-management" element={<RiskManagement />} />
                  <Route path="incident-management" element={<IncidentManagement />} />
                  <Route path="documents" element={<SafeDocuments />} />
                  <Route path="employees" element={<SafeEmployees />} />
                  <Route path="tasks" element={<Tasks />} />
                </Route>
                <Route path="/niza-finance" element={<NizaFinance />} />
                <Route path="/niza-elearning" element={<NizaELearning />}>
                  <Route index element={<ELearningHome />} />
                  <Route path="library" element={<CourseLibrary />} />
                  <Route path="my-courses" element={<MyCourses />} />
                  <Route path="builder" element={<CourseBuilder />} />
                  <Route path="course/:courseId" element={<CourseViewer />} />
                  <Route path="assigned" element={<AssignedCourses />} />
                  <Route path="certificates" element={<ELCertificates />} />
                  <Route path="assessments" element={<ELAssessments />} />
                  <Route path="analytics" element={<LearningAnalytics />} />
                  <Route path="settings" element={<ELSettings />} />
                </Route>
                <Route path="/niza-templates" element={<NizaTemplates />}>
                  <Route index element={<TemplatesHome />} />
                  <Route path="id-cards" element={<IDCards />} />
                  <Route path="business-cards" element={<BusinessCards />} />
                  <Route path="invoices" element={<Invoices />} />
                  <Route path="letterhead" element={<Letterhead />} />
                  <Route path="gift-cards" element={<GiftCards />} />
                  <Route path="email-signature" element={<EmailSignature />} />
                  <Route path="brand-settings" element={<BrandSettings />} />
                  <Route path="shared" element={<SharedTemplatesPage />} />
                  <Route path="store-hr" element={<StoreHRTemplatesPage />} />
                </Route>
                <Route path="/niza-analysis" element={<NizaAnalysis />}>
                  <Route index element={<NizaAnalysisHome />} />
                  <Route path="daily-sales" element={<DailySalesAdmin />} />
                  <Route path="branch-formats" element={<BranchFormats />} />
                  <Route path="xero-export" element={<XeroExport />} />
                  <Route path="category-alerts" element={<CategoryAlerts />} />
                  <Route path="email-agents" element={<EmailAgents />} />
                  <Route path="settings" element={<AnalysisSettings />} />
                  <Route path="supplier-ledger" element={<SupplierLedger />} />
                  <Route path="variance" element={<VarianceDashboard />} />
                  <Route path="category-mappings" element={<CategoryMappings />} />
                  <Route path="branch-performance" element={<BranchPerformance />} />
                  <Route path="data-flow" element={<DataFlowchart />} />
                  <Route path="live-preview" element={<LivePreview />} />
                  <Route path="uploaded-files" element={<UploadedFiles />} />
                  <Route path="formulas" element={<Formulas />} />
                </Route>
                <Route path="/niza-fuel" element={<NizaFuel />}>
                  <Route index element={<FuelStations />} />
                  <Route path="data" element={<FuelDataStatus />} />
                </Route>
                <Route path="/verify-certificate/:token" element={<VerifyCertificate />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            {/* AI assistant: available on every signed-in page and module */}
            <AiAssistantSidebar />
          </BrowserRouter>
          </TooltipProvider>
          </ActionItemsProvider>
        </DueFollowUpsProvider>
      </OrgBranchProvider>
    </AuthProvider>
    </ErrorBoundary>
  </QueryClientProvider>
);

export default App;
