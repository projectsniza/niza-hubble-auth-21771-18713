/* Generated from the source code: every routed screen and the local components it imports (2 levels).
 * Labels are exactly as written in the JSX; text built at run time ({...}) is left out.
 * Regenerate after UI changes. */
export interface ScreenInventory { entry: string; files: string[]; tabs: string[]; buttons: string[]; dialogs: string[]; fields: string[]; placeholders: string[]; options: string[]; menu: string[]; toasts: string[]; badges: string[]; tables: string[]; rpcs: string[]; functions: string[] }
export const INVENTORY: Record<string, ScreenInventory> = {
 "/": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/pages/Index.tsx"
  ],
  "entry": "src/pages/Index.tsx"
 },
 "/login": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "info@nizagroup.com"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Validation Error",
   "Login failed",
   "Welcome back!",
   "Could not send verification code",
   "2-Step Verification Required"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/auth/CodeVerification.tsx",
   "src/components/auth/LoginHeroGraphic.tsx",
   "src/components/auth/OtpInput.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/Login.tsx"
  ],
  "entry": "src/pages/Login.tsx"
 },
 "/dashboard": {
  "tabs": [],
  "buttons": [
   "View All",
   "My Profile",
   "Request Leave",
   "My Documents",
   "Pay Slips"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Please wait for login to finish, then try again",
   "Geolocation is not supported by your browser",
   "No active branch location is configured. Please contact your manager",
   "Clocked out successfully",
   "Password Changed"
  ],
  "tables": [
   "employees",
   "clock_ins",
   "locations",
   "profiles",
   "rota_shifts",
   "timesheets",
   "timesheet_entries",
   "organizations",
   "branches",
   "user_roles",
   "custom_roles"
  ],
  "rpcs": [
   "link_my_employee_record"
  ],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/dashboard/DashboardGrid.tsx",
   "src/components/dashboard/EmployeeDashboard.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/hero-art.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Home.tsx"
  ],
  "entry": "src/pages/dashboard/Home.tsx"
 },
 "/dashboard/overview": {
  "tabs": [],
  "buttons": [
   "View All"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "clock_ins",
   "contract_approvals",
   "events",
   "documents",
   "daily_reports",
   "maintenance_tickets"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Pending",
   "Overdue {formatDistanceToNow(new Date(doc.follow_up_date), )}"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/hero-art.tsx",
   "src/components/ui/scroll-area.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Overview.tsx"
  ],
  "entry": "src/pages/dashboard/Overview.tsx"
 },
 "/dashboard/visualization": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "clock_ins",
   "contract_approvals",
   "drive_offs",
   "lottery_games",
   "lottery_daily_records",
   "daily_reports",
   "maintenance_tickets",
   "leave_requests"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Visualization.tsx"
  ],
  "entry": "src/pages/dashboard/Visualization.tsx"
 },
 "/dashboard/employees": {
  "tabs": [
   "Standard Forms",
   "Custom Pages",
   "Contracts",
   "Documents",
   "Signed Documents",
   "Employee Details",
   "Contract Preview",
   "Sign / Reject",
   "Type Name",
   "Draw",
   "Upload",
   "Type",
   "All Employees",
   "Pending Onboardings {counts.pending_onboardings > 0 && ( )}",
   "Contract Approvals {counts.contract_approvals > 0 && ( )}",
   "Approved Contracts",
   "Bulk Uploads",
   "Bulk Upload Settings",
   "Teams",
   "Pending Accounts {counts.pending_accounts > 0 && ( )}",
   "Onboarding Settings"
  ],
  "buttons": [
   "Final Upload & Activate",
   "View",
   "Download PDF",
   "Edit",
   "Download Template",
   "Cancel",
   "Add Document",
   "Activate All ( )",
   "Upload Docs",
   "Activate",
   "Done",
   "Dismiss",
   "Review & Sign",
   "Fix",
   "Resubmit",
   "Add Employee",
   "Clear Search",
   "Add First Employee",
   "Add Custom Page",
   "Add Field",
   "Create your first page",
   "Add Template",
   "Upload",
   "Preview",
   "Add your first template",
   "Add your first document requirement",
   "Add Signed Document",
   "Add your first signed document",
   "Create",
   "Add Team",
   "Assign",
   "Create your first team",
   "Create Team",
   "Save Changes",
   "Select all",
   "Deselect all",
   "{isSavingAssignment ? ( <> Saving... ) : ( `Save ($ )` )}",
   "Edit details",
   "View Document",
   "{isUploadingRtw ? ( <> Uploading ( %) ) : ( <> )}",
   "Download",
   "Clear",
   "Previous Stage",
   "Download Draft PDF",
   "Save Draft",
   "Upload replacement",
   "Close",
   "Reopen for approval",
   "Replace File",
   "Add Certification",
   "Create Account",
   "Continue",
   "Bulk Upload"
  ],
  "dialogs": [
   "Approved Contract",
   "Delete this approved contract?",
   "Bulk Employee Upload",
   "Upload Documents for",
   "Delete Employee?",
   "Dismiss Duplicate Submission?",
   "Deactivate Employee",
   "Transfer Employee",
   "Delete Employee",
   "Custom Page",
   "Field",
   "Add Contract Template",
   "Document Requirement",
   "Signed Document Requirement",
   "Create New Team",
   "Edit Team",
   "Assign Employees to \" \"",
   "Contract Approval",
   "Sign Contract",
   "Edit Contract",
   "Edit Employee",
   "Add Certification",
   "Certifications — points"
  ],
  "fields": [
   "Organization",
   "Branch",
   "CSV File",
   "Document Name",
   "Description (optional)",
   "Required document (mandatory)",
   "Select File",
   "Expiry Date",
   "Reason for deactivation",
   "Last working day (optional)",
   "Additional notes (optional)",
   "Destination Branch",
   "Reset Timesheets, Holiday & Leave history",
   "Page Name",
   "Field Label",
   "Field Type",
   "Placeholder (optional)",
   "Required field",
   "Template Name",
   "Contract Type",
   "Mandatory document",
   "Requires e-signature verification",
   "Verification Message",
   "Document Name *",
   "Team Name",
   "First Name",
   "Last Name",
   "Email",
   "Phone",
   "Date of Birth",
   "Address",
   "Job Title",
   "Department",
   "Commencement Date",
   "Hours Per Week",
   "Salary Rate",
   "Place of Work",
   "Holiday Entitlement (days/year)",
   "Contract Date",
   "Select Document",
   "Expiry Date (if applicable)",
   "Type your name (appears in cursive)",
   "Draw your signature below",
   "Your Name (Employer Representative) *",
   "Date *",
   "Rejection Reason",
   "Type your name (will appear in cursive)",
   "Date",
   "Contract Date (date shown on the contract)",
   "Employer Signature Date",
   "Employee Name",
   "Employee Address",
   "Employer (Organisation)",
   "Branch (employee's place of work)",
   "Pay",
   "Employer Representative Name",
   "Registered Number",
   "VAT Number",
   "Place of Work (as printed on the contract)",
   "Registered Office",
   "Reason for the change",
   "Replace the signed copy",
   "Change history",
   "First Name *",
   "Last Name *",
   "Email *",
   "NI Number",
   "Join Date",
   "Status",
   "Name",
   "Certification Name *",
   "Tier",
   "Points",
   "Notes",
   "Set Password"
  ],
  "placeholders": [
   "Search employees",
   "Select organization",
   "Select branch",
   "e.g., Right to Work",
   "Brief description",
   "Search candidate name",
   "Search employees by name, email, role, phone",
   "All Organizations",
   "All Branches",
   "Status",
   "Select a reason",
   "Any additional notes",
   "Select a branch",
   "e.g., Emergency Contact",
   "Describe what this page collects",
   "e.g., Phone Number",
   "e.g., Enter phone number",
   "e.g., Full Time Contract",
   "e.g., Passport Copy",
   "Describe the document",
   "e.g., I confirm that this document is authentic and the information provided is accurate",
   "e.g., ID Card Copy, DBS Certificate",
   "Search teams",
   "Filter by branch",
   "e.g., Sales Team, Operations",
   "Team name",
   "e.g. 40 or Zero",
   "e.g. 12.50 or Basic per hour",
   "e.g. 28 or Pro rata",
   "Type your full name",
   "Explain why the contract is being rejected",
   "15 The Gallop, Sutton, Surrey, SM2 5RU",
   "Enter workplace address",
   "Select organisation",
   "e.g. 12.50",
   "e.g. Pay rate corrected after review",
   "AB123456C",
   "e.g., First Aid Level 3",
   "Optional notes",
   "Min 6 characters"
  ],
  "options": [
   "All Organizations",
   "All Branches",
   "{org ? ` — $ ` : ''}",
   "Full Time",
   "Part Time",
   "Contract",
   "Temporary",
   "hour",
   "annum",
   "per hour",
   "per year",
   "Pending",
   "Onboarding",
   "Active",
   "On Leave",
   "Inactive",
   "Terminated"
  ],
  "menu": [
   "View Profile",
   "Edit",
   "Add Certification",
   "Transfer",
   "Reactivate",
   "Deactivate",
   "Delete"
  ],
  "toasts": [
   "Could not load approved contracts",
   "Approved contract deleted",
   "No contract available",
   "Complete approved contract downloaded",
   "Failed to download contract PDF",
   "Please upload a CSV file",
   "Please select a file, organization, and branch",
   "No valid employees found in CSV",
   "Upload failed:",
   "Failed to load settings:",
   "Document name is required",
   "Document updated",
   "Document added",
   "Document removed",
   "Failed to load data:",
   "Failed to activate:",
   "Employee activated and moved to Pending Accounts",
   "Employee deleted. Folder preserved in Company Documents",
   "Failed to delete:",
   "No new files to upload",
   "Documents uploaded successfully",
   "All mandatory documents uploaded. Employee is now active!",
   "Could not load rejected contracts:",
   "Could not resubmit:",
   "Contract is back in the pending list",
   "Please select a reason",
   "Please select a destination branch",
   "Employee is already in this branch",
   "Page name is required",
   "Page updated",
   "Page created",
   "Page deleted",
   "Field label is required",
   "Field updated",
   "Field added",
   "Field deleted",
   "Template name is required",
   "Template created",
   "Template deleted",
   "Document requirement updated",
   "Document requirement added",
   "Document requirement removed",
   "Signed document requirement updated",
   "Signed document requirement added",
   "Signed document requirement removed",
   "Failed to load teams",
   "Please fill in all fields",
   "Team created successfully",
   "Failed to create team",
   "Team updated successfully",
   "Failed to update team",
   "Team deleted successfully",
   "Failed to delete team",
   "Failed to load employees",
   "Team assignments updated successfully",
   "Failed to save assignments",
   "Details updated",
   "Could not open this document",
   "Verified Employee Share Code Document uploaded successfully!",
   "Please save or cancel your contract edits before approving",
   "Please select a signature date",
   "Please enter your name as employer representative",
   "Please type your signature",
   "Please draw your signature",
   "Please upload a signature",
   "Please provide a rejection reason",
   "Generating complete contract PDF",
   "Complete contract PDF downloaded",
   "Failed to generate PDF",
   "Contract draft saved successfully",
   "Contract submitted for approval",
   "Please provide your signature and date",
   "No submitted contract was found to approve",
   "Contract approved and signed",
   "Complete contract PDF downloaded successfully",
   "Failed to generate contract PDF",
   "Could not load the contract history:",
   "Only a Super Admin can edit contracts",
   "No changes to save",
   "Please give a reason for changing an approved contract"
  ],
  "tables": [
   "organizations",
   "contract_approvals",
   "bulk_uploads",
   "bulk_upload_document_settings",
   "employees",
   "documents",
   "folders",
   "employee_onboarding",
   "profiles",
   "onboarding_form_settings",
   "onboarding_custom_pages",
   "onboarding_page_fields",
   "contract_templates",
   "document_requirements",
   "signed_document_requirements",
   "teams",
   "branches",
   "onboarding_form_responses",
   "contract_change_log",
   "signed_document_uploads",
   "user_roles",
   "custom_roles",
   "employee_certifications"
  ],
  "rpcs": [
   "transfer_employee",
   "approve_contract",
   "update_contract_details",
   "reopen_contract",
   "log_contract_signed_copy"
  ],
  "functions": [
   "create-user"
  ],
  "badges": [
   "Signed Contract Attached",
   "Awaiting Signed Upload",
   "Required",
   "Optional",
   "Uploaded",
   "Possible Duplicate",
   "Awaiting Admin Signature",
   "fields",
   "Disabled",
   "Default",
   "E-Sign",
   "Locked",
   "members",
   "In another team",
   "Current member",
   "document(s) uploaded",
   "No documents uploaded",
   "Uploaded & Verified",
   "Draft Saved ( )",
   "Draft Pending Save",
   "Contract Approved",
   "Ready to Save",
   "Account Pending"
  ],
  "files": [
   "src/components/employees/ApprovedContractsTab.tsx",
   "src/components/employees/BulkUploadDialog.tsx",
   "src/components/employees/BulkUploadSettings.tsx",
   "src/components/employees/BulkUploadedEmployees.tsx",
   "src/components/employees/ContractApprovalsTab.tsx",
   "src/components/employees/EditEmployeeDialog.tsx",
   "src/components/employees/EmployeeCertifications.tsx",
   "src/components/employees/EmployeeList.tsx",
   "src/components/employees/EmployeeStatusBadge.tsx",
   "src/components/employees/OnboardingSettings.tsx",
   "src/components/employees/TeamManagement.tsx",
   "src/components/onboarding/ContractApprovalDialog.tsx",
   "src/components/onboarding/ContractTemplate.tsx",
   "src/components/onboarding/EditApprovedContractDialog.tsx",
   "src/components/onboarding/PostApprovalOnboarding.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/alert.tsx",
   "src/components/ui/avatar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/dropdown-menu.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Employees.tsx"
  ],
  "entry": "src/pages/dashboard/Employees.tsx"
 },
 "/dashboard/employees/:id": {
  "tabs": [
   "Overview",
   "Documents",
   "Payroll"
  ],
  "buttons": [
   "Cancel",
   "Save Changes",
   "Add Certification",
   "Add Employee",
   "Clear Search",
   "Add First Employee",
   "Back to Employees",
   "Edit Profile",
   "Continue Onboarding",
   "Open in Documents"
  ],
  "dialogs": [
   "Edit Employee",
   "Add Certification",
   "Certifications — points",
   "Deactivate Employee",
   "Transfer Employee",
   "Delete Employee"
  ],
  "fields": [
   "First Name *",
   "Last Name *",
   "Email *",
   "Phone",
   "Date of Birth",
   "NI Number",
   "Address",
   "Job Title",
   "Department",
   "Organization",
   "Branch",
   "Join Date",
   "Status",
   "Name",
   "Certification Name *",
   "Tier",
   "Points",
   "Notes",
   "Reason for deactivation",
   "Last working day (optional)",
   "Additional notes (optional)",
   "Destination Branch",
   "Reset Timesheets, Holiday & Leave history"
  ],
  "placeholders": [
   "AB123456C",
   "Select organization",
   "Select branch",
   "e.g., First Aid Level 3",
   "Optional notes",
   "Search employees by name, email, role, phone",
   "All Organizations",
   "All Branches",
   "Status",
   "Select a reason",
   "Any additional notes",
   "Select a branch"
  ],
  "options": [
   "Pending",
   "Onboarding",
   "Active",
   "On Leave",
   "Inactive",
   "Terminated",
   "All Organizations",
   "All Branches",
   "{org ? ` — $ ` : ''}"
  ],
  "menu": [
   "View Profile",
   "Edit",
   "Add Certification",
   "Transfer",
   "Reactivate",
   "Deactivate",
   "Delete"
  ],
  "toasts": [
   "First name, last name, and email are required",
   "Employee updated successfully",
   "Failed to update employee:",
   "Employee Profile Updated",
   "Enter certification name",
   "Certification added",
   "Certification removed",
   "Please select a reason",
   "Please select a destination branch",
   "Employee is already in this branch",
   "Password Changed"
  ],
  "tables": [
   "employees",
   "profiles",
   "employee_certifications",
   "user_roles",
   "custom_roles",
   "employee_onboarding",
   "documents",
   "contract_approvals",
   "salary_structures",
   "payroll_records",
   "onboarding_form_responses",
   "employee_learning_stats",
   "course_progress"
  ],
  "rpcs": [
   "transfer_employee"
  ],
  "functions": [],
  "badges": [
   "Completed"
  ],
  "files": [
   "src/components/employees/EditEmployeeDialog.tsx",
   "src/components/employees/EditEmployeeDialog.tsx",
   "src/components/employees/EmployeeCertifications.tsx",
   "src/components/employees/EmployeeCertifications.tsx",
   "src/components/employees/EmployeeList.tsx",
   "src/components/employees/EmployeeStatusBadge.tsx",
   "src/components/employees/EmployeeStatusBadge.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/avatar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/dropdown-menu.tsx",
   "src/components/ui/hover-card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/EmployeeProfile.tsx"
  ],
  "entry": "src/pages/dashboard/EmployeeProfile.tsx"
 },
 "/dashboard/my-profile": {
  "tabs": [
   "My Leave",
   "Schedule",
   "Docs",
   "Payslips"
  ],
  "buttons": [
   "Request Leave",
   "Cancel",
   "Submit Request"
  ],
  "dialogs": [
   "Request Leave"
  ],
  "fields": [
   "Leave Type",
   "Start Date",
   "End Date",
   "Reason"
  ],
  "placeholders": [
   "Select leave type",
   "Enter reason for leave"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Cannot submit",
   "New Leave Request",
   "Success",
   "Error"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "leave_requests",
   "rota_shifts",
   "documents",
   "payroll_records",
   "leave_types",
   "training_assignments",
   "clock_ins"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/avatar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/MyProfile.tsx"
  ],
  "entry": "src/pages/dashboard/MyProfile.tsx"
 },
 "/dashboard/onboarding": {
  "tabs": [
   "Employee Details",
   "Documents",
   "Contract Preview",
   "Sign / Reject",
   "Type Name",
   "Draw",
   "Upload",
   "Contract Approvals",
   "Approved Contracts"
  ],
  "buttons": [
   "Upload replacement",
   "Close",
   "Reopen for approval",
   "Review & Sign",
   "Start New Onboarding",
   "Add New Employee",
   "Continue",
   "View",
   "Replace File",
   "Previous Stage",
   "Edit details",
   "Cancel",
   "View Document",
   "{isUploadingRtw ? ( <> Uploading ( %) ) : ( <> )}",
   "Download",
   "Clear",
   "Edit",
   "Delete",
   "In Progress",
   "Approved Contracts"
  ],
  "dialogs": [
   "Edit Contract",
   "Contract Approval",
   "Delete this approved contract?"
  ],
  "fields": [
   "Contract Date (date shown on the contract)",
   "Employer Signature Date",
   "Employee Name",
   "Employee Address",
   "Job Title",
   "Commencement Date",
   "Employer (Organisation)",
   "Branch (employee's place of work)",
   "Hours Per Week",
   "Pay",
   "Holiday Entitlement (days/year)",
   "Employer Representative Name",
   "Registered Number",
   "VAT Number",
   "Place of Work (as printed on the contract)",
   "Registered Office",
   "Reason for the change",
   "Replace the signed copy",
   "Change history",
   "First Name",
   "Last Name",
   "Email",
   "Phone",
   "Date of Birth",
   "Address",
   "Department",
   "Organization",
   "Branch",
   "Salary Rate",
   "Place of Work",
   "Contract Date",
   "Select Document",
   "Expiry Date (if applicable)",
   "Type your name (appears in cursive)",
   "Draw your signature below",
   "Your Name (Employer Representative) *",
   "Date *",
   "Rejection Reason"
  ],
  "placeholders": [
   "Select organisation",
   "Select branch",
   "e.g. 40 or Zero",
   "e.g. 12.50",
   "e.g. 28 or Pro rata",
   "e.g. Pay rate corrected after review",
   "Search by employee name",
   "Search employees",
   "e.g. 12.50 or Basic per hour",
   "Type your full name",
   "Explain why the contract is being rejected"
  ],
  "options": [
   "per hour",
   "per year"
  ],
  "menu": [],
  "toasts": [
   "Could not load the contract history:",
   "Only a Super Admin can edit contracts",
   "No changes to save",
   "Please give a reason for changing an approved contract",
   "Contract updated",
   "Please give a reason for reopening this contract",
   "Contract reopened — it is waiting for approval again",
   "Signed copy replaced",
   "No filled form found for this document",
   "Failed to generate the form PDF",
   "Complete approved contract downloaded",
   "Failed to download contract PDF:",
   "Failed to open file:",
   "Please select the signed contract file to upload",
   "Signed contract uploaded successfully",
   "Physical signed documents confirmed",
   "Onboarding process completed. Employee profile is now active",
   "Password Changed",
   "Details updated",
   "Could not open this document",
   "Verified Employee Share Code Document uploaded successfully!",
   "Please save or cancel your contract edits before approving",
   "Please select a signature date",
   "Please enter your name as employer representative",
   "Please type your signature",
   "Please draw your signature",
   "Please upload a signature",
   "Please provide a rejection reason",
   "Generating complete contract PDF",
   "Complete contract PDF downloaded",
   "Failed to generate PDF",
   "Could not load approved contracts",
   "Approved contract deleted",
   "Failed to download contract"
  ],
  "tables": [
   "contract_change_log",
   "organizations",
   "branches",
   "documents",
   "onboarding_form_responses",
   "employees",
   "contract_approvals",
   "signed_document_requirements",
   "signed_document_uploads",
   "employee_onboarding",
   "profiles",
   "user_roles",
   "custom_roles",
   "folders"
  ],
  "rpcs": [
   "update_contract_details",
   "reopen_contract",
   "log_contract_signed_copy"
  ],
  "functions": [],
  "badges": [
   "Needs Admin Signature",
   "Contract Approved",
   "Required",
   "Uploaded",
   "Ready to Save",
   "document(s) uploaded",
   "No documents uploaded",
   "Uploaded & Verified",
   "Completed",
   "Pending Docs"
  ],
  "files": [
   "src/components/employees/EmployeeStatusBadge.tsx",
   "src/components/onboarding/ContractApprovalDialog.tsx",
   "src/components/onboarding/EditApprovedContractDialog.tsx",
   "src/components/onboarding/OnboardingApprovals.tsx",
   "src/components/onboarding/OnboardingManagement.tsx",
   "src/components/onboarding/PostApprovalOnboarding.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/avatar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Onboarding.tsx"
  ],
  "entry": "src/pages/dashboard/Onboarding.tsx"
 },
 "/dashboard/onboarding/:id": {
  "tabs": [
   "Type",
   "Draw",
   "Upload"
  ],
  "buttons": [
   "Add Row",
   "Previous Stage",
   "Download PDF Copy",
   "Save Draft",
   "Download Draft PDF",
   "Clear",
   "Cancel",
   "View",
   "Replace",
   "Remove",
   "Add Custom Document",
   "Confirm Verification",
   "Edit Profile",
   "Create Profile Anyway"
  ],
  "dialogs": [
   "Sign Contract",
   "Admin E-Signature & Verification",
   "Possible Duplicate Employee Detected"
  ],
  "fields": [
   "Closing date for applications",
   "Job Title",
   "Date Employment Commenced",
   "Name and Address of Employer",
   "Previous Salary",
   "Please provide a brief summary of your previous duties:",
   "Reason for leaving:",
   "Are you required to work any period of notice?",
   "Length of notice:",
   "Please list any other qualifications gained which you feel may support your application:",
   "Please list any dates you are not available for interview:",
   "Name",
   "Address",
   "Telephone",
   "Email",
   "Relationship",
   "Signature (To be signed by employee while uploading)",
   "TELEPHONE NUMBER OF YOUR BRANCH:",
   "BUILDING SOCIETY ROLL NUMBER (if applicable):",
   "Date",
   "Type your name (will appear in cursive)",
   "Document Expiry Date",
   "Upload File",
   "Expiry Date",
   "Document Title",
   "File",
   "Verifier Name *",
   "Verifier Role *",
   "Signature *",
   "Male",
   "Female",
   "6 National Insurance number (if known)",
   "11 What type of Student Loan do you have?",
   "Plan 1",
   "Plan 2",
   "12 Did you finish your studies before the last 6 April?",
   "First Name *",
   "Last Name *",
   "Email Address *",
   "Phone Number",
   "Date of Birth",
   "National Insurance Number *",
   "Residential Address",
   "Organization *",
   "Branch Location *",
   "Department",
   "Commencement Date",
   "Reporting Line Manager",
   "Contact Full Name *",
   "Contact Phone Number *"
  ],
  "placeholders": [
   "e.g., Sales Assistant",
   "Select",
   "e.g., SW1A 1AA",
   "e.g., 07123 456789",
   "e.g., £25,000 per annum",
   "e.g., 2 weeks",
   "e.g., Jan 2020 - Dec 2022",
   "e.g., 2015",
   "e.g., 2020",
   "Phone or email required",
   "e.g., Former Manager",
   "e.g., Barclays, HSBC, Nationwide",
   "Full branch address",
   "As it appears on your bank account",
   "Select organization",
   "15 The Gallop, Sutton, Surrey, SM2 5RU",
   "Enter workplace address",
   "Type your full name",
   "e.g., Driver License, Reference Letter",
   "Full Name",
   "e.g., HR Manager",
   "e.g., United Kingdom",
   "AB 12 34 56 C",
   "John",
   "Doe",
   "john@example.com",
   "+44 7xxx xxx xxx",
   "Full residential address and postcode",
   "Select branch",
   "Store Assistant",
   "Select department",
   "Select manager",
   "Emergency contact name",
   "Select relationship"
  ],
  "options": [
   "Mr",
   "Mrs",
   "Ms",
   "Miss",
   "Dr",
   "hour",
   "annum",
   "Spouse",
   "Parent",
   "Sibling",
   "Child",
   "Friend",
   "Partner",
   "Other"
  ],
  "menu": [],
  "toasts": [
   "Application form saved successfully",
   "Please fill in all required fields",
   "PDF downloaded successfully",
   "Bank details saved successfully",
   "Please fill in all required fields correctly",
   "Contract draft saved successfully",
   "Contract submitted for approval",
   "Please provide your signature and date",
   "No submitted contract was found to approve",
   "Contract approved and signed",
   "Generating complete contract PDF",
   "Complete contract PDF downloaded successfully",
   "Failed to generate contract PDF",
   "Failed to load document requirements",
   "Could not open document:",
   "Please upload all mandatory documents before continuing",
   "Documents saved successfully",
   "Verification details attached",
   "Please provide verifier name, role, and signature",
   "Starter checklist saved successfully",
   "Password Changed",
   "Please fill in all required fields (Name, Email, Organization, Branch)",
   "National Insurance Number is required",
   "Emergency contact name and phone are required",
   "Emergency contact phone cannot be the same as employee phone",
   "Please upload all mandatory documents",
   "Basic details updated",
   "Basic details saved"
  ],
  "tables": [
   "onboarding_form_responses",
   "contract_approvals",
   "employee_onboarding",
   "employees",
   "document_requirements",
   "documents",
   "folders",
   "profiles",
   "user_roles",
   "custom_roles",
   "onboarding_form_settings",
   "organizations",
   "branches",
   "departments"
  ],
  "rpcs": [
   "approve_contract"
  ],
  "functions": [],
  "badges": [
   "Form Saved ( )",
   "Draft Pending Save",
   "Bank Details Saved ( )",
   "Draft Saved ( )",
   "Compliance Checklist",
   "Required",
   "E-Signature",
   "Optional",
   "Attached",
   "Checklist Saved ( )"
  ],
  "files": [
   "src/components/onboarding/ApplicationForm.tsx",
   "src/components/onboarding/BankDetailsForm.tsx",
   "src/components/onboarding/ContractTemplate.tsx",
   "src/components/onboarding/DocumentUploadStep.tsx",
   "src/components/onboarding/StarterChecklist.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/radio-group.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/AddEmployee.tsx"
  ],
  "entry": "src/pages/dashboard/AddEmployee.tsx"
 },
 "/dashboard/add-employee": {
  "tabs": [
   "Type",
   "Draw",
   "Upload"
  ],
  "buttons": [
   "Add Row",
   "Previous Stage",
   "Download PDF Copy",
   "Save Draft",
   "Download Draft PDF",
   "Clear",
   "Cancel",
   "View",
   "Replace",
   "Remove",
   "Add Custom Document",
   "Confirm Verification",
   "Edit Profile",
   "Create Profile Anyway"
  ],
  "dialogs": [
   "Sign Contract",
   "Admin E-Signature & Verification",
   "Possible Duplicate Employee Detected"
  ],
  "fields": [
   "Closing date for applications",
   "Job Title",
   "Date Employment Commenced",
   "Name and Address of Employer",
   "Previous Salary",
   "Please provide a brief summary of your previous duties:",
   "Reason for leaving:",
   "Are you required to work any period of notice?",
   "Length of notice:",
   "Please list any other qualifications gained which you feel may support your application:",
   "Please list any dates you are not available for interview:",
   "Name",
   "Address",
   "Telephone",
   "Email",
   "Relationship",
   "Signature (To be signed by employee while uploading)",
   "TELEPHONE NUMBER OF YOUR BRANCH:",
   "BUILDING SOCIETY ROLL NUMBER (if applicable):",
   "Date",
   "Type your name (will appear in cursive)",
   "Document Expiry Date",
   "Upload File",
   "Expiry Date",
   "Document Title",
   "File",
   "Verifier Name *",
   "Verifier Role *",
   "Signature *",
   "Male",
   "Female",
   "6 National Insurance number (if known)",
   "11 What type of Student Loan do you have?",
   "Plan 1",
   "Plan 2",
   "12 Did you finish your studies before the last 6 April?",
   "First Name *",
   "Last Name *",
   "Email Address *",
   "Phone Number",
   "Date of Birth",
   "National Insurance Number *",
   "Residential Address",
   "Organization *",
   "Branch Location *",
   "Department",
   "Commencement Date",
   "Reporting Line Manager",
   "Contact Full Name *",
   "Contact Phone Number *"
  ],
  "placeholders": [
   "e.g., Sales Assistant",
   "Select",
   "e.g., SW1A 1AA",
   "e.g., 07123 456789",
   "e.g., £25,000 per annum",
   "e.g., 2 weeks",
   "e.g., Jan 2020 - Dec 2022",
   "e.g., 2015",
   "e.g., 2020",
   "Phone or email required",
   "e.g., Former Manager",
   "e.g., Barclays, HSBC, Nationwide",
   "Full branch address",
   "As it appears on your bank account",
   "Select organization",
   "15 The Gallop, Sutton, Surrey, SM2 5RU",
   "Enter workplace address",
   "Type your full name",
   "e.g., Driver License, Reference Letter",
   "Full Name",
   "e.g., HR Manager",
   "e.g., United Kingdom",
   "AB 12 34 56 C",
   "John",
   "Doe",
   "john@example.com",
   "+44 7xxx xxx xxx",
   "Full residential address and postcode",
   "Select branch",
   "Store Assistant",
   "Select department",
   "Select manager",
   "Emergency contact name",
   "Select relationship"
  ],
  "options": [
   "Mr",
   "Mrs",
   "Ms",
   "Miss",
   "Dr",
   "hour",
   "annum",
   "Spouse",
   "Parent",
   "Sibling",
   "Child",
   "Friend",
   "Partner",
   "Other"
  ],
  "menu": [],
  "toasts": [
   "Application form saved successfully",
   "Please fill in all required fields",
   "PDF downloaded successfully",
   "Bank details saved successfully",
   "Please fill in all required fields correctly",
   "Contract draft saved successfully",
   "Contract submitted for approval",
   "Please provide your signature and date",
   "No submitted contract was found to approve",
   "Contract approved and signed",
   "Generating complete contract PDF",
   "Complete contract PDF downloaded successfully",
   "Failed to generate contract PDF",
   "Failed to load document requirements",
   "Could not open document:",
   "Please upload all mandatory documents before continuing",
   "Documents saved successfully",
   "Verification details attached",
   "Please provide verifier name, role, and signature",
   "Starter checklist saved successfully",
   "Password Changed",
   "Please fill in all required fields (Name, Email, Organization, Branch)",
   "National Insurance Number is required",
   "Emergency contact name and phone are required",
   "Emergency contact phone cannot be the same as employee phone",
   "Please upload all mandatory documents",
   "Basic details updated",
   "Basic details saved"
  ],
  "tables": [
   "onboarding_form_responses",
   "contract_approvals",
   "employee_onboarding",
   "employees",
   "document_requirements",
   "documents",
   "folders",
   "profiles",
   "user_roles",
   "custom_roles",
   "onboarding_form_settings",
   "organizations",
   "branches",
   "departments"
  ],
  "rpcs": [
   "approve_contract"
  ],
  "functions": [],
  "badges": [
   "Form Saved ( )",
   "Draft Pending Save",
   "Bank Details Saved ( )",
   "Draft Saved ( )",
   "Compliance Checklist",
   "Required",
   "E-Signature",
   "Optional",
   "Attached",
   "Checklist Saved ( )"
  ],
  "files": [
   "src/components/onboarding/ApplicationForm.tsx",
   "src/components/onboarding/BankDetailsForm.tsx",
   "src/components/onboarding/ContractTemplate.tsx",
   "src/components/onboarding/DocumentUploadStep.tsx",
   "src/components/onboarding/StarterChecklist.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/radio-group.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/AddEmployee.tsx"
  ],
  "entry": "src/pages/dashboard/AddEmployee.tsx"
 },
 "/dashboard/documents": {
  "tabs": [
   "All Documents",
   "Staff Document Checklist Audit",
   "Overdue",
   "Upcoming",
   "Submissions",
   "Recycle Bin"
  ],
  "buttons": [
   "Cancel",
   "Cancel (Keep Document)",
   "Download document",
   "Empty Recycle Bin",
   "Restore",
   "Delete permanently",
   "View Document",
   "Approve",
   "Reject",
   "Export Excel (.xlsx)",
   "Export CSV",
   "Configure ( )",
   "Rescan Records",
   "Clear Filters",
   "Split View",
   "Prev",
   "Next",
   "Open",
   "Download",
   "Open / Download File",
   "Reset to Auto",
   "Verify all on file",
   "Close Split View",
   "Save & Next Staff",
   "Delete requirement",
   "Add Requirement",
   "Done",
   "Clear Expiry Date",
   "Clear",
   "Upload",
   "New Folder",
   "Go to root",
   "Create Folder",
   "Upload Document"
  ],
  "dialogs": [
   "Create a new folder",
   "Delete Document Move to Bin",
   "Permanently Delete Document?",
   "Empty Recycle Bin?",
   "Reject Document Submission",
   "Configure Audit Checklist Requirements",
   "Upload Document",
   "Rename Folder",
   "Delete Folder"
  ],
  "fields": [
   "Folder name",
   "Colour",
   "Show this folder in Niza Safe Documents",
   "Rejection Reason",
   "Select File",
   "Document Name",
   "Expiry Date",
   "Your Name *",
   "Your Role/Designation *",
   "Signature *"
  ],
  "placeholders": [
   "Enter folder name",
   "Search deleted files by name, original folder, employee",
   "e.g., Document is illegible, expired, or incorrect type",
   "Search staff, store, email",
   "All Companies",
   "All Stores",
   "Audit Status",
   "Filter by Missing",
   "e.g. Passport valid to 2029 / Share code verified",
   "Requirement Name (e.g. DBS Check, Food Hygiene Level 2)",
   "Description / Guide (optional)",
   "Enter document name (optional)",
   "Enter your full name",
   "e.g., HR Manager",
   "Search documents"
  ],
  "options": [
   "All Companies",
   "All Stores",
   "All Statuses",
   "🟢 Complete (6 Docs)",
   "🟡 Incomplete (3–5 Docs)",
   "🔴 Priority (0–2 Docs)",
   "Any Requirement",
   "Missing:",
   "🔵 On File (Verified)",
   "🟡 Pending Review",
   "🔴 Missing",
   "🟠 Expired",
   "⚪ Not Applicable"
  ],
  "menu": [],
  "toasts": [
   "Error",
   "Folder Created",
   "Could not load the recycle bin:",
   "Document permanently deleted",
   "Recycle bin emptied",
   "Failed to open document",
   "Please provide a rejection reason",
   "The audit change could not be saved:",
   "The audit change could not be saved",
   "Failed to load employee audit data",
   "All documents on file were marked verified",
   "Reset checklist to system auto-detected files",
   "Please enter a requirement name",
   "A requirement with this name already exists",
   "Custom requirement added",
   "Requirement removed from checklist",
   "Excel audit matrix exported successfully",
   "Failed to export Excel audit",
   "CSV audit exported successfully",
   "Failed to export CSV",
   "Could not load document preview",
   "Upload failed:",
   "Completed all filtered staff members!",
   "Document Uploaded",
   "Password Changed",
   "Only a Super Admin can delete documents",
   "Document moved to Recycle Bin (available for 90 days)",
   "Folder renamed successfully",
   "Folder deleted",
   "Open a folder first to drop files into it"
  ],
  "tables": [
   "folders",
   "documents",
   "profiles",
   "onboarding_form_responses",
   "organizations",
   "branches",
   "employees",
   "user_roles",
   "custom_roles",
   "document_follow_up_settings"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Move to Bin",
   "Signed Document",
   "No verification required",
   "left",
   "Pending",
   "Approved",
   "Rejected",
   "2-Line Boxes & Split View",
   "Complete",
   "Incomplete",
   "Priority",
   "Complete (6/6)",
   "Incomplete ( / )",
   "Priority ( / )",
   "Custom",
   "Follow-up:",
   "Expires:",
   "Click to view in folder"
  ],
  "files": [
   "src/components/documents/CreateFolderDialog.tsx",
   "src/components/documents/DeleteDocumentConfirmDialog.tsx",
   "src/components/documents/DocumentDetailsDialog.tsx",
   "src/components/documents/DocumentRecycleBinTab.tsx",
   "src/components/documents/DocumentSubmissionsTab.tsx",
   "src/components/documents/StaffDocumentAuditTab.tsx",
   "src/components/documents/UploadDocumentDialog.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/alert.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Documents.tsx"
  ],
  "entry": "src/pages/dashboard/Documents.tsx"
 },
 "/dashboard/documents/submit": {
  "tabs": [],
  "buttons": [
   "Cancel",
   "Submit Document",
   "View Document"
  ],
  "dialogs": [
   "Submit Document for Approval"
  ],
  "fields": [
   "Select Employee *",
   "Document Name *",
   "Expiry Date (Optional)",
   "Upload File *",
   "Notes (Optional)"
  ],
  "placeholders": [
   "Choose an employee",
   "e.g., Right to Work, ID Card, Certificate",
   "Add any additional notes for the reviewer"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Failed to load employees",
   "Please fill in all required fields",
   "Failed to submit document",
   "File size must be less than 20MB",
   "Password Changed",
   "Failed to open document"
  ],
  "tables": [
   "profiles",
   "employees",
   "documents",
   "user_roles",
   "custom_roles"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Pending",
   "Approved",
   "Rejected"
  ],
  "files": [
   "src/components/documents/DocumentSubmissionsSidebar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/sheet.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/SubmitDocuments.tsx"
  ],
  "entry": "src/pages/dashboard/SubmitDocuments.tsx"
 },
 "/dashboard/documents/todo": {
  "tabs": [],
  "buttons": [
   "Read receipt",
   "Acceptance",
   "Follow up within 7d",
   "Follow up within 30d",
   "Follow up overdue",
   "Reset filters"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/table.tsx",
   "src/pages/dashboard/DocumentsTodo.tsx"
  ],
  "entry": "src/pages/dashboard/DocumentsTodo.tsx"
 },
 "/dashboard/attendance": {
  "tabs": [
   "Calendar",
   "Pending",
   "Mandatory",
   "Pending requests",
   "Mandatory leave",
   "Overview"
  ],
  "buttons": [
   "Request Leave",
   "Today",
   "Cancel",
   "Submit Request",
   "Leave Type Settings",
   "Add time off",
   "Previous month",
   "Next month",
   "Cancel & Re-apply",
   "Approve",
   "Reject",
   "Add mandatory leave",
   "Save Changes",
   "Add UK Default Types",
   "Add Leave Type",
   "Submit for Re-approval"
  ],
  "dialogs": [
   "Request Leave",
   "Add Time Off",
   "Add Mandatory Leave",
   "Leave Type Settings",
   "Cancel & Re-apply Leave"
  ],
  "fields": [
   "Leave Type *",
   "Start Date *",
   "End Date *",
   "Notes",
   "Supporting Document * Required",
   "Employee *",
   "Title *",
   "Description",
   "Paid leave",
   "Name *",
   "Days Allowed",
   "Requires supporting document",
   "New Start Date *",
   "New End Date *",
   "Reason for Change *"
  ],
  "placeholders": [
   "Select leave type",
   "Optional notes",
   "Filter absences",
   "Select employee",
   "Select type",
   "e.g., Christmas Shutdown",
   "Leave empty for unlimited",
   "e.g., Compassionate Leave",
   "Explain why this approved leave is being cancelled and rescheduled"
  ],
  "options": [
   "{new Date(2025, i).toLocaleString('default', )}",
   "{type.days_allowed && `($ days)`}",
   "All absences",
   "Pending only",
   "Annual leave",
   "Sickness",
   "Date raised (Oldest first)",
   "Date raised (Newest first)",
   "Employee name"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Only HR and Super Admin can approve or reject leave requests",
   "Please select new start and end dates",
   "Please provide a reason for re-applying",
   "End date must be on or after start date",
   "Leave re-submitted for approval",
   "Please fill all required fields",
   "This leave type requires a supporting document",
   "Failed to upload document",
   "Time off added successfully",
   "Mandatory leave added",
   "Mandatory leave deleted",
   "Please enter leave type name",
   "Leave type added",
   "Leave type deleted",
   "Leave type updated",
   "All default leave types already exist",
   "Not logged in",
   "Employee record not found",
   "Leave request submitted successfully"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "leave_requests",
   "leave_types",
   "mandatory_leave"
  ],
  "rpcs": [
   "link_my_employee_record"
  ],
  "functions": [],
  "badges": [
   "Pending",
   "Required",
   "Re-applied",
   "Re-applied (needs re-approval)",
   "Missing required document"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/card.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Attendance.tsx"
  ],
  "entry": "src/pages/dashboard/Attendance.tsx"
 },
 "/dashboard/scheduling": {
  "tabs": [
   "Balances",
   "Monthly tracker",
   "Payroll REF",
   "Weekly Entry",
   "Monthly",
   "Shop Target Hours",
   "Abnormal Behaviour",
   "Staff List (Live)",
   "Weekly Timesheets",
   "Holiday Balance",
   "Reports",
   "Hour Targets",
   "Lock Status",
   "Rota Settings"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Previous month",
   "Next month",
   "Refresh",
   "Export CSV",
   "Export",
   "Edit payroll notes",
   "Cancel",
   "Save",
   "Unlock",
   "Full View",
   "Weekly View",
   "Enter Passcode",
   "Lock Scheduling",
   "{creatingAll ? 'Creating...' : `Create All ($ )`}",
   "Apply to All",
   "Clear All",
   "Clear",
   "Save Changes",
   "Edit in Weekly View",
   "Add Temporary Employee",
   "Edit",
   "End engagement",
   "Archive (history preserved)",
   "Lock & Submit Month",
   "Preview",
   "Back",
   "Export XLSX",
   "Mark as Left",
   "Flag as Left"
  ],
  "dialogs": [
   "Edit Payroll Notes",
   "Store Scheduling 2-Step Verification",
   "Edit Timesheet",
   "Add Temporary Employee",
   "Edit Temporary Employee",
   "Archive temporary employee?",
   "{step === 'form' ? ( Lock Monthly Schedule for ) : ( Preview & Confirm — )}",
   "Mark staff as Left the Job"
  ],
  "fields": [
   "View By:",
   "Target hrs",
   "Low ≤",
   "High ≥",
   "ANNUM / PER HOUR",
   "NOTES",
   "Restricted rota permissions",
   "Enable",
   "Disable",
   "Hide shift labels in rotas from employees",
   "Ability to accept and decline shifts",
   "Activate open shifts",
   "Allowed shift time increment",
   "Start Time",
   "End Time",
   "Hours",
   "Holiday",
   "Sick",
   "ADJ+/-",
   "First Name *",
   "Last Name",
   "Role / Position",
   "Borrowed From *",
   "Source Name *",
   "Start Date *",
   "End Date",
   "Borrowed From",
   "Passcode",
   "Reason (optional)"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Search branch or organization…",
   "e.g. 320",
   "e.g. 280",
   "e.g. 360",
   "Select year",
   "Search employees",
   "e.g., £27,500.00 or £12.50",
   "e.g., Please add Management Allowance of £602.36",
   "Search employee…",
   "Search branch or organization",
   "e.g. Cashier, Stock cover",
   "Select source branch",
   "e.g. ABC Agency, Friend, External",
   "Optional",
   "e.g., April schedule verified and submitted for payroll",
   "Enter passcode",
   "Search…"
  ],
  "options": [
   "All Branches",
   "Any time (per minute) — default",
   "Every 5 minutes (e.g. 10:05, 10:10)",
   "Every 10 minutes (e.g. 10:10, 10:20)",
   "Every 15 minutes (quarter-hour)",
   "Every 20 minutes",
   "Every 30 minutes (half-hour)",
   "Every 60 minutes (full hour only)",
   "WEEK",
   "Other (external / agency)"
  ],
  "menu": [
   "Holiday Tracker Same layout as the HDAY_TRACKER sheet in the Time Sheet workbook",
   "Balance Report Summary, one line per person, hours by month, with status colours"
  ],
  "toasts": [
   "All values must be numbers ≥ 0",
   "High threshold must be greater than low threshold",
   "Failed to fetch holiday data",
   "All balances recalculated",
   "Saved successfully",
   "Failed to save",
   "Only Super Admin, Admin, and HR can export holiday balances",
   "There is nobody to export for this selection",
   "Could not create the Excel file",
   "Exported to CSV",
   "Settings saved successfully",
   "Store account email not found",
   "Failed to fetch timesheet data",
   "All employees already have timesheets for this week",
   "Employee not found",
   "This date is outside the selected 21st-20th payroll period",
   "This payroll period is locked",
   "Timesheet saved",
   "Timesheet approved",
   "This payroll period is locked. Contact a Super Admin to unlock",
   "Shift cleared",
   "Only Super Admin, Admin, and HR can export timesheets",
   "There are no weeks in this payroll period to export",
   "Formatted Excel timesheet exported",
   "Could not create the formatted Excel timesheet",
   "Weekly scheduling locked",
   "No editable day is inside the selected 21st-20th payroll period",
   "Timing applied to all days",
   "All days cleared",
   "Store scheduling unlocked successfully",
   "Password Changed",
   "First name, branch and organization are required",
   "Please enter the source name for \"Other\"",
   "Temporary employee added",
   "First name is required",
   "Temporary employee updated",
   "This payroll period is locked — unlock it in Lock Status before editing",
   "Please enter a confirmation message before locking",
   "Monthly schedule locked and submitted",
   "Please enter a message before previewing",
   "Monthly schedule unlocked",
   "Failed to export:"
  ],
  "tables": [
   "branches",
   "branch_weekly_hour_targets",
   "organizations",
   "employee_payroll_notes",
   "employees",
   "timesheets",
   "timesheet_entries",
   "employee_contracts",
   "holiday_balances",
   "timesheet_month_locks",
   "profiles",
   "rota_settings",
   "temporary_timesheet_entries",
   "temporary_employees",
   "user_roles",
   "custom_roles",
   "clock_ins",
   "employee_separations",
   "rota_shifts"
  ],
  "rpcs": [
   "calculate_holiday_balance",
   "link_my_employee_record"
  ],
  "functions": [],
  "badges": [
   "configured",
   "pending",
   "Not set",
   "Closed",
   "Locked - Read-Only",
   "staff",
   "+ h temp",
   "h / h •",
   "incl. h temp",
   "TEMP",
   "Outside payroll",
   "auto-refresh 30s",
   "inside",
   "LEFT — {sep.reason ? ` · $ ` : ''}",
   "Active"
  ],
  "files": [
   "src/components/auth/CodeVerification.tsx",
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/scheduling/BranchHourTargets.tsx",
   "src/components/scheduling/FullMonthEntryView.tsx",
   "src/components/scheduling/HolidayBalance.tsx",
   "src/components/scheduling/MonthCloseReminder.tsx",
   "src/components/scheduling/MonthlyHoursPanel.tsx",
   "src/components/scheduling/MonthlyLockStatus.tsx",
   "src/components/scheduling/RotaSettings.tsx",
   "src/components/scheduling/TempStaffSection.tsx",
   "src/components/scheduling/TimesheetMonthLock.tsx",
   "src/components/scheduling/TimesheetPasscodeModal.tsx",
   "src/components/scheduling/TimesheetView.tsx",
   "src/components/scheduling/holiday/BalancesView.tsx",
   "src/components/scheduling/holiday/HolidayKpis.tsx",
   "src/components/scheduling/holiday/TrackerView.tsx",
   "src/components/scheduling/reports/AbnormalBehaviourReport.tsx",
   "src/components/scheduling/reports/SchedulingReports.tsx",
   "src/components/scheduling/reports/ShopTargetHoursReport.tsx",
   "src/components/scheduling/reports/StaffListLive.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/dropdown-menu.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/radio-group.tsx",
   "src/components/ui/scroll-area.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/sheet.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Scheduling.tsx"
  ],
  "entry": "src/pages/dashboard/Scheduling.tsx"
 },
 "/dashboard/clock-ins": {
  "tabs": [
   "Locations",
   "Clock-in History"
  ],
  "buttons": [
   "Decimal (e.g., 8.200333)",
   "DMS (e.g., 8°12'01.2\"N)",
   "Add Location",
   "Clock Out",
   "Add First Location",
   "Active"
  ],
  "dialogs": [
   "Add New Location",
   "Edit Location"
  ],
  "fields": [
   "Location Name *",
   "Organization *",
   "Branch *",
   "Address",
   "Coordinate Format",
   "Latitude *",
   "Longitude *",
   "Geofence Radius (meters)"
  ],
  "placeholders": [
   "e.g., Main Office - London",
   "Select organization",
   "Full address",
   "Search locations",
   "Search by employee name",
   "All Organizations",
   "All Branches"
  ],
  "options": [
   "All Organizations",
   "All Branches",
   "{new Date(2025, i).toLocaleString('default', )}"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Geolocation is not supported by your browser",
   "Please fill in all required fields",
   "Invalid coordinate format. Use decimal (e.g., 8.200333) or DMS (e.g., 8°12\\",
   "Location created successfully",
   "Invalid coordinate format",
   "Location updated successfully",
   "Location switched off. Its clock-in history is kept",
   "Location deleted successfully",
   "Please wait for login to finish, then try again",
   "Clocked in successfully",
   "No active clock-in session found",
   "Clocked out successfully"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "locations",
   "clock_ins",
   "branches",
   "organizations"
  ],
  "rpcs": [
   "link_my_employee_record"
  ],
  "functions": [],
  "badges": [
   "QR"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/ClockIns.tsx"
  ],
  "entry": "src/pages/dashboard/ClockIns.tsx"
 },
 "/dashboard/payroll": {
  "tabs": [
   "Salary Setup {unconfiguredEmployees.length > 0 && ( )}",
   "Monthly Payroll",
   "Payroll History",
   "Categories"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Download",
   "Configure",
   "Edit Basic Salary",
   "Monthly Adjustments",
   "Delete Salary Structure",
   "Generate Payroll",
   "PDF",
   "Export",
   "Add Category",
   "Cancel",
   "Save",
   "Add",
   "Save Adjustments"
  ],
  "dialogs": [
   "Basic Salary",
   "Category",
   "Delete ?",
   "Monthly Adjustments -"
  ],
  "fields": [
   "View By:",
   "Basic Salary (£)",
   "Category Name",
   "Type",
   "Description (Optional)"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Search employees",
   "Amount",
   "e.g., Performance Bonus",
   "Brief description"
  ],
  "options": [
   "All Branches",
   "Addition (Allowance)",
   "Deduction"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Salary structure saved",
   "Monthly adjustments saved",
   "No new payroll to generate",
   "Salary structure deleted",
   "Payroll record deleted",
   "Category deleted",
   "Category name is required",
   "Category updated",
   "Category created"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "salary_structures",
   "payroll_records",
   "payroll_categories",
   "payroll_items"
  ],
  "rpcs": [
   "replace_payroll_items"
  ],
  "functions": [],
  "badges": [
   "Not Configured",
   "Completed",
   "Default"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/scroll-area.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/sheet.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Payroll.tsx"
  ],
  "entry": "src/pages/dashboard/Payroll.tsx"
 },
 "/dashboard/performance": {
  "tabs": [],
  "buttons": [
   "Save Review",
   "Add Review",
   "Manage Criteria",
   "Add Criteria",
   "Export Report",
   "Cancel",
   "Delete",
   "All Company",
   "By Organization",
   "By Branch",
   "Add First Review"
  ],
  "dialogs": [
   "Performance Review",
   "Manage Performance Criteria",
   "Delete Review",
   "Delete Criteria"
  ],
  "fields": [
   "Employee *",
   "Period Start",
   "Period End",
   "Performance Criteria Ratings",
   "Overall Rating (1-5)",
   "Goals",
   "Goals Progress (%)",
   "Feedback",
   "Criteria Name *",
   "Description",
   "Weight",
   "View By:"
  ],
  "placeholders": [
   "Select employee",
   "Employee goals",
   "Manager feedback",
   "e.g., Technical Skills",
   "Criteria description",
   "Select Organization",
   "Select Branch",
   "Search employees"
  ],
  "options": [
   "Star"
  ],
  "menu": [
   "Edit",
   "Delete"
  ],
  "toasts": [
   "Password Changed",
   "Please select an employee",
   "Review updated successfully",
   "Review added successfully",
   "Review deleted successfully",
   "Please enter a criteria name",
   "Criteria added successfully",
   "Criteria deleted successfully",
   "No reviews to export",
   "Report exported successfully",
   "Failed to export report"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "branches",
   "performance_reviews",
   "performance_criteria",
   "organizations"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Weight:"
  ],
  "files": [
   "src/components/performance/ReviewFormDialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/dropdown-menu.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Performance.tsx"
  ],
  "entry": "src/pages/dashboard/Performance.tsx"
 },
 "/dashboard/daily-reports": {
  "tabs": [
   "List View",
   "Folder View"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Cancel",
   "Upload Report/Invoice",
   "Manage Vendors",
   "Clear",
   "View Details",
   "Show more",
   "All Stores",
   "View",
   "Download",
   "Delete this file"
  ],
  "dialogs": [
   "Manage Vendors",
   "Upload Report or Invoice",
   "Delete report?",
   "Delete this file?"
  ],
  "fields": [
   "View By:",
   "Vendor Name *",
   "Contact Email",
   "Contact Phone",
   "Notes",
   "Organization *",
   "Branch *",
   "Title *",
   "Type",
   "Custom Type Name *",
   "Tag Vendors (optional)",
   "Report Date *",
   "Attach Files * (Multiple allowed)",
   "Report month:",
   "Report date:",
   "Filter by report date:",
   "Submitted By",
   "Organization",
   "Branch",
   "Submitted At",
   "Tagged Vendors",
   "Attached Files"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "e.g. ABC Wholesale Ltd",
   "vendor@example.co.uk",
   "Optional",
   "Enter custom report name",
   "Enter custom type name",
   "Search reports",
   "All dates"
  ],
  "options": [
   "All Branches",
   "Report",
   "Invoice",
   "Receipt",
   "Letters",
   "Other",
   "All dates ( )"
  ],
  "menu": [],
  "toasts": [
   "Error",
   "Name required",
   "Branch required",
   "Password Changed",
   "Missing Information",
   "New Daily Report",
   "Report Submitted",
   "File deleted",
   "Deleted"
  ],
  "tables": [
   "vendors",
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "daily_reports",
   "documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Inactive",
   "+ more"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/components/vendors/VendorManagementDialog.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/DailyReports.tsx"
  ],
  "entry": "src/pages/dashboard/DailyReports.tsx"
 },
 "/dashboard/events": {
  "tabs": [],
  "buttons": [
   "By Organization",
   "By Branch",
   "Create Event",
   "Create"
  ],
  "dialogs": [
   "Create Event / Announcement",
   "Delete Event"
  ],
  "fields": [
   "View By:",
   "Title *",
   "Description",
   "Type",
   "Visibility",
   "Organization *",
   "Branch *",
   "Event Date",
   "Pin this event"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Event title",
   "Event description",
   "Search events"
  ],
  "options": [
   "All Branches",
   "Announcement",
   "Company Event",
   "Training",
   "Employee Event",
   "Urgent",
   "Entire Company",
   "Organization Only",
   "Branch Only"
  ],
  "menu": [],
  "toasts": [
   "Please enter a title",
   "Please select an organization",
   "Please select a branch",
   "Event created successfully",
   "Event deleted successfully"
  ],
  "tables": [
   "organizations",
   "branches",
   "events"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Events.tsx"
  ],
  "entry": "src/pages/dashboard/Events.tsx"
 },
 "/dashboard/elearning": {
  "tabs": [
   "All",
   "Pending",
   "In Progress",
   "Completed"
  ],
  "buttons": [
   "View Details",
   "Create Training",
   "Cancel",
   "Close",
   "Delete",
   "Start Training",
   "Mark as Completed"
  ],
  "dialogs": [
   "Create New Training",
   "Delete training?"
  ],
  "fields": [
   "Training Title *",
   "Description",
   "Training Date",
   "Completion Deadline",
   "Tags (comma separated)",
   "Assign to Store Account(s) *",
   "Upload Training Documents",
   "Upload Completed Checklist / Evidence (Optional)"
  ],
  "placeholders": [
   "Search trainings",
   "All Organizations",
   "All Branches",
   "e.g., Fire Safety Training",
   "Brief description of the training",
   "e.g., Safety, Mandatory, Compliance"
  ],
  "options": [
   "All Organizations",
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Validation Error",
   "Error",
   "Training Created",
   "Training Started",
   "Training Completed",
   "Deleted"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "trainings",
   "training_documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/ELearning.tsx"
  ],
  "entry": "src/pages/dashboard/ELearning.tsx"
 },
 "/dashboard/templates": {
  "tabs": [],
  "buttons": [
   "Download",
   "Print"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "Search templates",
   "Filter by folder"
  ],
  "options": [
   "All Folders",
   "Identity",
   "Business Cards",
   "Email",
   "Documents"
  ],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/select.tsx",
   "src/pages/dashboard/Templates.tsx"
  ],
  "entry": "src/pages/dashboard/Templates.tsx"
 },
 "/dashboard/settings": {
  "tabs": [
   "Pending ( )",
   "Super Admins ( )",
   "HR ( )",
   "Store Accounts ( )",
   "Employees ( )",
   "Profile",
   "Password",
   "Organizations",
   "Users",
   "Custom Roles",
   "Messages",
   "Documents",
   "Departments",
   "Business Rules",
   "Security & 2FA"
  ],
  "buttons": [
   "Add Employee",
   "Clear Search",
   "Add First Employee",
   "Cancel",
   "Refresh",
   "Add option",
   "Save",
   "Use group default",
   "Create Role",
   "Create First Role",
   "Copy email address",
   "Edit",
   "Reset password for this custom account",
   "Delete role",
   "Create Role & User",
   "Save Changes",
   "Update Password",
   "Add",
   "Add Follow-up",
   "Create Organization",
   "Add Branch",
   "Refresh Status",
   "Test Passcode Dialog",
   "Remove",
   "{savingTs ? ( <> Saving... ) : ( <> )}",
   "Copy secret passcode for this branch",
   "Reset",
   "Link employee record",
   "Edit user",
   "Reset password",
   "Deactivate user",
   "Reactivate user",
   "Delete user",
   "Create Account",
   "Change"
  ],
  "dialogs": [
   "Deactivate Employee",
   "Transfer Employee",
   "Delete Employee",
   "Create Custom Role",
   "Edit Custom Role",
   "Reset Account Password",
   "Delete Custom Role",
   "Delete Organization",
   "Delete Branch",
   "Disable System-Wide 2FA?",
   "Remove Timesheet Passcode?",
   "Remove Branch Passcode?",
   "Create Account",
   "Edit User",
   "Reset Password",
   "Delete User",
   "Add Branch",
   "Create Organization",
   "Edit Branch",
   "Edit Organization",
   "Change email",
   "Super Admin 2-Step Verification"
  ],
  "fields": [
   "Reason for deactivation",
   "Last working day (optional)",
   "Additional notes (optional)",
   "Destination Branch",
   "Reset Timesheets, Holiday & Leave history",
   "Employee Messaging",
   "Group Chats",
   "Allow File Attachments",
   "Maximum Attachment Size",
   "Read Receipts",
   "Typing Indicators",
   "Notification Sounds",
   "Message Retention Period",
   "Passcode",
   "Editing rules for",
   "Account Email",
   "New Password *",
   "Confirm Password *",
   "Department Name",
   "Organization (Optional)",
   "Enable Auto Follow-ups",
   "Follow-up Intervals (days before expiry)",
   "Verification Mode for Timesheets & Rota",
   "Email (from employee record)",
   "Display Name (for welcome message)",
   "Temporary Password",
   "Confirm Password",
   "Assign Role",
   "HR Access Level",
   "Organization",
   "Branch",
   "Display Name",
   "Role",
   "New Password",
   "Branch Name",
   "Address (Optional)",
   "Organization Name",
   "Registered Office Address",
   "Registration Number (Optional)",
   "VAT Number (Optional)",
   "Create Document Folder",
   "Role Name *",
   "Description",
   "Base Role Type *",
   "Email Address *",
   "Password *",
   "Full Name *",
   "Branches {formData.organization_id ? `($ available)` : '(select org first)'}",
   "Registration Number",
   "VAT Number",
   "Email",
   "New email address",
   "Confirm New Password"
  ],
  "placeholders": [
   "Search employees by name, email, role, phone",
   "All Organizations",
   "All Branches",
   "Status",
   "Select a reason",
   "Any additional notes",
   "Select a branch",
   "Enter passcode",
   "Add an option",
   "Minimum 6 characters",
   "Re-enter new password",
   "e.g., Retail, Management, Finance",
   "Search departments",
   "Search branches",
   "Enter unique code",
   "Search by name or email",
   "e.g., Ajay",
   "Min 6 characters",
   "Confirm password",
   "From employee record",
   "Display name for welcome message",
   "Select organization",
   "Select branch",
   "Enter new password",
   "Confirm new password",
   "e.g., London Office",
   "e.g., 123 High Street, London",
   "e.g., Niza Group Eastbourne",
   "e.g., 15 The Gallop, Sutton, Surrey, SM2 5RU",
   "e.g., 12345678",
   "e.g., GB123456789",
   "e.g., Store Supervisor",
   "Describe the role's responsibilities",
   "user@company.com",
   "Enter full name",
   "Enter branch name",
   "Enter branch address",
   "Enter organization name",
   "Enter your name",
   "name@company.com"
  ],
  "options": [
   "All Organizations",
   "All Branches",
   "{org ? ` — $ ` : ''}",
   "Group default (all organisations)",
   "Employee",
   "Store Account",
   "HR Admin",
   "Super Admin",
   "Full Access (All Organizations)",
   "Organization Only",
   "Branch Only",
   "Full Access",
   "HR"
  ],
  "menu": [
   "View Profile",
   "Edit",
   "Add Certification",
   "Transfer",
   "Reactivate",
   "Deactivate",
   "Delete"
  ],
  "toasts": [
   "Please select a reason",
   "Please select a destination branch",
   "Employee is already in this branch",
   "Failed to load message settings",
   "Message settings saved successfully",
   "That option already exists",
   "Failed to load custom roles:",
   "Please enter a role name",
   "Please fill in all user credential fields",
   "Password must be at least 6 characters",
   "Store Account users must be assigned to exactly one branch",
   "An account with this email already exists. Use a different email",
   "Custom role and user created successfully",
   "Nothing was saved:",
   "Failed to create role:",
   "User account created and linked to role",
   "Role updated but user creation failed:",
   "Custom role updated successfully",
   "Failed to update role:",
   "Failed to update account status:",
   "Please enter a new password",
   "Passwords do not match",
   "Password reset failed:",
   "Warning: Could not deactivate some linked user accounts",
   "Custom role deleted successfully",
   "Failed to delete role:",
   "Failed to update role status:",
   "Please enter a department name",
   "You must be logged in to add departments",
   "Department added successfully",
   "Department name cannot be empty",
   "Department updated",
   "Department deleted",
   "Maximum 10 follow-ups allowed",
   "At least one follow-up interval is required",
   "Document follow-up settings saved",
   "Settings saved, but the alert emails could not be sent:",
   "No documents are due for an alert right now. Emails go out automatically each day",
   "System-Wide 2FA Enabled. 2-Step OTP required for user sign-in",
   "System-Wide 2FA Disabled. Normal password sign-in is now active",
   "Timesheets & Rota verification disabled. Direct access granted",
   "Timesheets & Rota protected with Passcode verification",
   "Timesheets & Rota 2FA enabled. Store accounts will require email OTP codes",
   "Please enter a passcode",
   "Passcode removed. Timesheets will allow normal login until a new passcode is configured",
   "Passcode copied to clipboard",
   "Please enter a passcode for this branch",
   "Branch passcode copied to clipboard",
   "Test verification passed successfully!",
   "Failed to load pending employees:",
   "This email is already registered. Please use a different email",
   "User updated successfully",
   "User deactivated",
   "User activated",
   "User email missing",
   "No matching employee record found for this user email",
   "Employee record linked successfully",
   "User deleted successfully",
   "Password Changed",
   "Only a Super Admin can change profile details",
   "Name cannot be empty",
   "Profile updated successfully",
   "Please fill in all password fields",
   "New passwords do not match",
   "Password must be at least 6 characters long",
   "User email not found",
   "Password updated successfully",
   "Only a Super Admin can change the email address",
   "Please enter a valid email address",
   "This is already your current email address",
   "Email updated successfully",
   "Super Admin password updated successfully"
  ],
  "tables": [
   "employees",
   "profiles",
   "message_settings",
   "custom_roles",
   "departments",
   "organizations",
   "document_follow_up_settings",
   "user_roles",
   "branches"
  ],
  "rpcs": [
   "transfer_employee"
  ],
  "functions": [
   "create-user",
   "reset-password",
   "document-expiry-alerts",
   "delete-user"
  ],
  "badges": [
   "Always Enabled",
   "{getBoolValue('allow_file_attachments') ? `Up to $ MB` : 'Disabled'}",
   "{getValue('message_retention_days') === '0' ? 'Forever' : `$ days`}",
   "View only",
   "Own value",
   "Using group default",
   "{canEdit && ( )}",
   "HR Based",
   "Store Account Based",
   "Employee Based",
   "Inactive",
   "No User Linked",
   "Safe",
   "Finance",
   "Templates",
   "Fuel",
   "Super Admin Exclusive",
   "Branches",
   "Unique Passcode",
   "No Passcode Set",
   "Custom:",
   "Deactivated",
   "Pending Activation",
   "No Account Linked"
  ],
  "files": [
   "src/components/auth/CodeVerification.tsx",
   "src/components/auth/OtpInput.tsx",
   "src/components/employees/EmployeeList.tsx",
   "src/components/messaging/MessageSettingsPanel.tsx",
   "src/components/scheduling/TimesheetPasscodeModal.tsx",
   "src/components/settings/BusinessRulesPanel.tsx",
   "src/components/settings/CreateBranchDialog.tsx",
   "src/components/settings/CreateOrganizationDialog.tsx",
   "src/components/settings/CustomRoleForm.tsx",
   "src/components/settings/CustomRolesManagement.tsx",
   "src/components/settings/DepartmentManagement.tsx",
   "src/components/settings/DocumentSettingsPanel.tsx",
   "src/components/settings/EditBranchDialog.tsx",
   "src/components/settings/EditOrganizationDialog.tsx",
   "src/components/settings/OrganizationManagement.tsx",
   "src/components/settings/SecuritySettingsPanel.tsx",
   "src/components/settings/UserManagement.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/alert.tsx",
   "src/components/ui/avatar.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Settings.tsx"
  ],
  "entry": "src/pages/dashboard/Settings.tsx"
 },
 "/dashboard/maintenance": {
  "tabs": [],
  "buttons": [
   "By Organization",
   "By Branch",
   "Raise Ticket",
   "Clear",
   "View Details",
   "Mark In Progress",
   "Mark Resolved",
   "Reopen ticket",
   "Edit title",
   "Delete Ticket",
   "Cancel"
  ],
  "dialogs": [
   "Create Maintenance Ticket",
   "Mark Ticket as Resolved",
   "Delete ticket?"
  ],
  "fields": [
   "View By:",
   "Organization *",
   "Branch *",
   "Issue Title *",
   "Priority *",
   "Detailed Description *",
   "Supporting Documents/Images",
   "Filter by date:",
   "Priority",
   "Status",
   "Reported By",
   "Branch",
   "Organization",
   "Created",
   "Resolved",
   "Description",
   "Attached Files",
   "Update Status:",
   "Priority:",
   "Resolution Evidence",
   "Closure Notes",
   "Evidence Files *"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Brief description of the issue",
   "Provide detailed explanation of the maintenance issue",
   "Search maintenance tickets",
   "Describe how the issue was resolved"
  ],
  "options": [
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Could not load tickets",
   "Missing Information",
   "Error",
   "Ticket Created",
   "Status Updated",
   "Attachment Required",
   "Resolved",
   "Deleted"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "maintenance_tickets",
   "documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Maintenance.tsx"
  ],
  "entry": "src/pages/dashboard/Maintenance.tsx"
 },
 "/dashboard/uk-compliance": {
  "tabs": [
   "Bradford Scores",
   "Absence Records",
   "Thresholds",
   "Data Retention",
   "Data Requests",
   "GDPR",
   "Bradford Factor"
  ],
  "buttons": [
   "Record Absence",
   "View",
   "Edit",
   "Complete RTW",
   "Add Threshold",
   "Deactivate",
   "Cancel",
   "Add Policy",
   "Log Request",
   "Start",
   "Complete",
   "Delete Request"
  ],
  "dialogs": [
   "Absence Details",
   "Request Details"
  ],
  "fields": [
   "Employee",
   "Absence Type",
   "Start Date",
   "End Date",
   "Reason (optional)",
   "Threshold Score",
   "Action Required",
   "Description",
   "Color (for display)",
   "Type",
   "Dates",
   "Days",
   "RTW Interview",
   "Reason",
   "Data Category",
   "Retention Period (months)",
   "Legal Basis",
   "Request Type",
   "Requester Name",
   "Requester Email",
   "Notes",
   "Status",
   "Requester",
   "Due Date",
   "Created"
  ],
  "placeholders": [
   "Select employee",
   "What action should be taken",
   "Select category",
   "Describe the policy and any exceptions",
   "Additional details about the request"
  ],
  "options": [
   "Sickness",
   "Unauthorised",
   "Other",
   "Informal Discussion",
   "Verbal Warning",
   "Written Warning",
   "Final Warning",
   "Dismissal Review",
   "Data Access Request",
   "Right to Erasure",
   "Rectification",
   "Data Portability"
  ],
  "menu": [],
  "toasts": [
   "Please choose the employee and both dates",
   "The end date cannot be before the start date",
   "Absence updated",
   "Absence recorded",
   "Return to work recorded",
   "Threshold updated",
   "Threshold added",
   "Threshold deactivated",
   "Policy updated",
   "Policy added",
   "Policy deactivated",
   "Request updated",
   "Data request logged",
   "Request deleted"
  ],
  "tables": [
   "absence_records",
   "bradford_thresholds",
   "employees",
   "gdpr_retention_policies",
   "gdpr_data_requests"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "No Action"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/components/uk-compliance/BradfordFactor.tsx",
   "src/components/uk-compliance/GDPRSettings.tsx",
   "src/pages/dashboard/UKCompliance.tsx"
  ],
  "entry": "src/pages/dashboard/UKCompliance.tsx"
 },
 "/dashboard/safety-tasks": {
  "tabs": [],
  "buttons": [
   "Start",
   "Complete",
   "Cancel"
  ],
  "dialogs": [
   "Complete Task"
  ],
  "fields": [
   "Search",
   "Status",
   "Reference Documents",
   "Upload Evidence (optional)"
  ],
  "placeholders": [
   "Search tasks"
  ],
  "options": [
   "All",
   "Pending",
   "In Progress",
   "Completed"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Error",
   "Success"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "safety_tasks",
   "documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "High",
   "Medium",
   "Low",
   "Completed",
   "In Progress",
   "Pending"
  ],
  "files": [
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/SafetyTasks.tsx"
  ],
  "entry": "src/pages/dashboard/SafetyTasks.tsx"
 },
 "/dashboard/messages": {
  "tabs": [],
  "buttons": [
   "Action Items {openActionCount > 0 && ( )}",
   "Raise action item",
   "Open module",
   "Mark done",
   "Close action",
   "Submit",
   "Cancel",
   "Remind Later",
   "Mark as Done",
   "Confirm Done",
   "Go to",
   "Delete ( )",
   "Search",
   "Open",
   "Close action item mode",
   "Attach file",
   "{actionItemMode ? `Action: $ ` : 'Action Item'}",
   "Mention someone",
   "Start a new message",
   "New Direct Message",
   "Start Chat",
   "Delete conversation",
   "Close"
  ],
  "dialogs": [
   "Action Required Pending",
   "Delete Conversation",
   "New Direct Message",
   "Raise Action Item"
  ],
  "fields": [
   "Assign to",
   "What needs to be done",
   "Module / sidebar section",
   "Date concerned (optional)",
   "Due by (optional)",
   "Explanation"
  ],
  "placeholders": [
   "What did you do? (optional)",
   "e.g. Uploaded missing invoices for 02/09/2026 into Daily Sales",
   "Search messages",
   "Select Assignee",
   "Search conversations",
   "Search by colleague name, email, or store",
   "Select a store / admin / user",
   "e.g. Missing invoice upload",
   "e.g. Invoice missing for 02/09/2026 in Daily Reports"
  ],
  "options": [
   "{u.role && ( ( ) )}",
   "{p.role ? `($ )` : ''}"
  ],
  "menu": [
   "Reply",
   "Raise action item"
  ],
  "toasts": [
   "Conversation started",
   "Conversation deleted",
   "Password Changed",
   "Failed to delete messages",
   "Select who must action this",
   "Enter what needs to be done"
  ],
  "tables": [
   "message_settings",
   "conversation_participants",
   "user_roles",
   "profiles",
   "employees",
   "custom_roles",
   "messages"
  ],
  "rpcs": [
   "get_messaging_profiles"
  ],
  "functions": [
   "bulk-delete-messages"
  ],
  "badges": [
   "Pending",
   "Module:",
   "Due:",
   "Admin",
   "HR",
   "Store",
   "Action Item:",
   "Action Item",
   "new",
   "Super Admin",
   "Store Manager",
   "Staff"
  ],
  "files": [
   "src/components/messaging/ActionItemsPanel.tsx",
   "src/components/messaging/ActionRequiredPopup.tsx",
   "src/components/messaging/ChatArea.tsx",
   "src/components/messaging/ConversationList.tsx",
   "src/components/messaging/MessagingPanel.tsx",
   "src/components/messaging/NewConversationDialog.tsx",
   "src/components/messaging/RaiseActionItemDialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Messages.tsx"
  ],
  "entry": "src/pages/dashboard/Messages.tsx"
 },
 "/dashboard/store-templates": {
  "tabs": [
   "Shared by Admin ( )",
   "My Templates ( )"
  ],
  "buttons": [
   "Download",
   "Delete",
   "Add Template",
   "Folders",
   "Add First Template",
   "Cancel"
  ],
  "dialogs": [
   "Create New Template"
  ],
  "fields": [
   "Template Title *",
   "Description",
   "Template Type",
   "Custom Type Name *",
   "Template File (Optional)"
  ],
  "placeholders": [
   "Enter template title",
   "Describe this template",
   "Enter custom type name"
  ],
  "options": [
   "Other"
  ],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/dashboard/StoreTemplates.tsx"
  ],
  "entry": "src/pages/dashboard/StoreTemplates.tsx"
 },
 "/dashboard/lottery": {
  "tabs": [
   "New game",
   "Move slot",
   "Price only"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Cancel",
   "Save planogram change",
   "Save",
   "Sheet 1: Monthly",
   "Sheet 2: Daily",
   "Export CSV",
   "Save All",
   "Add Game",
   "Add First Game",
   "Planogram Change",
   "Save All Changes"
  ],
  "dialogs": [
   "Planogram change · Slot",
   "Add New Scratchcard Game",
   "Edit Game"
  ],
  "fields": [
   "View By:",
   "Change date",
   "Final closing in dispenser",
   "Unsold tickets removed / returned",
   "National Lottery game number",
   "Ticket price (£)",
   "Game title (optional)",
   "New pack tickets activated",
   "Dispenser slot",
   "New slot number",
   "New ticket price (£)",
   "Notes (optional)",
   "Stock Begin",
   "Activated",
   "Stock End",
   "Returned",
   "Working Stock (Calculated)",
   "Physical Count",
   "Difference",
   "Dispenser slot *",
   "National Lottery game no. *",
   "Start date *",
   "Ticket Price (£) *",
   "Game Name *"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "e.g. 1612",
   "e.g. £10 Million Cash",
   "e.g. Camelot planogram PG-2611",
   "Enter sales value (£) from till",
   "e.g. 7",
   "e.g. Lucky 7s, Diamond Fortune",
   "e.g. 1, 3, 6, 10",
   "e.g., Lucky 7s, Diamond Fortune",
   "e.g. 1503"
  ],
  "options": [
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Planogram change saved. Earlier days keep their original game and price",
   "Password Changed",
   "Failed to save till report:",
   "Game added to its slot",
   "Failed to add game:",
   "Game details updated",
   "Failed to update game:",
   "Failed to save:",
   "Game removed from its slot. Its history is kept",
   "Monthly summary saved",
   "Data saved successfully",
   "This lottery month is locked by head office and can no longer be edited",
   "No changes to save"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "lottery_games",
   "lottery_daily_records",
   "lottery_monthly_summaries",
   "lottery_month_locks",
   "lottery_game_price_history"
  ],
  "rpcs": [
   "apply_lottery_planogram_change",
   "add_lottery_game_to_slot",
   "end_lottery_slot_game"
  ],
  "functions": [],
  "badges": [
   "Add game number",
   "Moved from Slot on",
   "Unsaved",
   "Price follows history by date"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/lottery/ChangeHistoryLog.tsx",
   "src/components/lottery/PlanogramChangeDialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/scroll-area.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/Lottery.tsx"
  ],
  "entry": "src/pages/dashboard/Lottery.tsx"
 },
 "/dashboard/reminders": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "Add a task"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Failed to load reminders",
   "Failed to add task",
   "Task added",
   "Failed to update task",
   "Failed to delete task"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "reminders"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/scroll-area.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Reminders.tsx"
  ],
  "entry": "src/pages/dashboard/Reminders.tsx"
 },
 "/dashboard/notifications": {
  "tabs": [],
  "buttons": [
   "Mark all as read",
   "Clear filters"
  ],
  "dialogs": [],
  "fields": [
   "Search",
   "Category",
   "Status",
   "Date Range"
  ],
  "placeholders": [
   "Search notifications",
   "All categories",
   "All"
  ],
  "options": [
   "All categories",
   "Documents",
   "Messages",
   "Employees",
   "Security",
   "Reports",
   "All",
   "Unread",
   "Read"
  ],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "New"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/Notifications.tsx"
  ],
  "entry": "src/pages/dashboard/Notifications.tsx"
 },
 "/dashboard/drive-offs": {
  "tabs": [],
  "buttons": [
   "file attached",
   "Clear draft",
   "Cancel",
   "Record Drive-Off",
   "Export Monthly",
   "Record First Drive-Off"
  ],
  "dialogs": [
   "Supporting Files -",
   "Delete Drive-Off Record?"
  ],
  "fields": [],
  "placeholders": [
   "Select organization",
   "Select branch",
   "e.g., AB12 CDE",
   "e.g., Ford Focus",
   "Select fuel",
   "Pump",
   "Name of cashier",
   "Select status",
   "Enter reference/receipt number",
   "How was this resolved?",
   "Additional notes about the incident",
   "Internal notes (Head Office only)",
   "All Organizations",
   "All Branches",
   "Search by plate, cashier, fuel type"
  ],
  "options": [
   "Pump",
   "Not Set",
   "Fuel Guardian",
   "Police Complaint",
   "Payment",
   "All Organizations",
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Draft cleared",
   "Upload failed",
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Fuel Guardian",
   "Police Complaint",
   "Untracked",
   "Payment Completed",
   "Payment Pending",
   "Till 1: £",
   "Till 2: £",
   "Till 3: £",
   "Till 4: £",
   "Till 5: £"
  ],
  "files": [
   "src/components/drive-offs/DriveOffCard.tsx",
   "src/components/drive-offs/DriveOffExport.tsx",
   "src/components/drive-offs/DriveOffFormDialog.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/form.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/DriveOffs.tsx"
  ],
  "entry": "src/pages/dashboard/DriveOffs.tsx"
 },
 "/dashboard/customer-accounts": {
  "tabs": [],
  "buttons": [
   "Add Month",
   "Edit",
   "Review",
   "Add Item",
   "Record Payment",
   "Mark Fully Paid",
   "Confirm Paid",
   "Unmark Paid",
   "Request Record Payment",
   "Request Mark Fully Paid",
   "Cancel",
   "Reject",
   "New Customer",
   "Add Customer",
   "View Account"
  ],
  "dialogs": [
   "Add Monthly Account",
   "Add Item",
   "Record Payment",
   "Review Payment Request",
   "Delete Customer?"
  ],
  "fields": [
   "Month",
   "Year",
   "Total Due (£)",
   "Notes",
   "Description *",
   "Amount (£) *",
   "Purchase Date",
   "Tax (£)",
   "Discount (£)",
   "Payment Method",
   "Payment Date",
   "Evidence Files *",
   "Evidence",
   "Approved Amount (£) — editable",
   "Rejection Reason (only if rejecting)",
   "Customer Name *",
   "Email",
   "Phone",
   "Address",
   "Organization",
   "Branch *"
  ],
  "placeholders": [
   "Optional",
   "Item description",
   "Optional context for the super admin",
   "All Organizations",
   "All Branches",
   "Search customers",
   "Full name",
   "email@example.com",
   "Contact number",
   "Address",
   "Select organization",
   "Select branch",
   "Optional notes"
  ],
  "options": [
   "Cash",
   "Card",
   "Bank Transfer",
   "Other",
   "Cheque",
   "All Organizations",
   "All Branches",
   "Select"
  ],
  "menu": [],
  "toasts": [
   "Please enter a valid amount",
   "Payment recorded",
   "Please upload at least one evidence file (cheque, receipt, etc.)",
   "Payment request submitted for super admin approval",
   "Password Changed"
  ],
  "tables": [
   "customer_payments",
   "customer_monthly_accounts",
   "documents",
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "✓ Paid on"
  ],
  "files": [
   "src/components/customer-accounts/CustomerAccountDetail.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/CustomerAccounts.tsx"
  ],
  "entry": "src/pages/dashboard/CustomerAccounts.tsx"
 },
 "/dashboard/daily-summary": {
  "tabs": [
   "Consolidated Comparison",
   "Weekly View (Mon–Sun)",
   "Entry",
   "My Analytics",
   "Yearly Comparison",
   "Branch View"
  ],
  "buttons": [
   "From:",
   "To:",
   "Export CSV"
  ],
  "dialogs": [],
  "fields": [
   "Summary Notes (optional)",
   "Same period only (to / )"
  ],
  "placeholders": [
   "Any observations, issues or context for the day"
  ],
  "options": [
   "This year + previous",
   "Line",
   "Bars",
   "All Organizations",
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Failed to load summary",
   "Could not load the yearly comparison:",
   "Password Changed",
   "Failed to load daily summaries",
   "CSV exported"
  ],
  "tables": [
   "daily_summaries",
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "branches",
   "Total:",
   "customers",
   "L fuel"
  ],
  "files": [
   "src/components/daily-summary/BranchComparison.tsx",
   "src/components/daily-summary/DailySummaryCharts.tsx",
   "src/components/daily-summary/DailySummaryCharts.tsx",
   "src/components/daily-summary/DailySummaryForm.tsx",
   "src/components/daily-summary/YearlyComparison.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/calendar.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/popover.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/contexts/OrgBranchContext.tsx",
   "src/pages/dashboard/DailySummary.tsx"
  ],
  "entry": "src/pages/dashboard/DailySummary.tsx"
 },
 "/dashboard/daily-sales-upload": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [
   "Sale date",
   "Report week"
  ],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Your account is not linked to a branch",
   "Both X-Read and Department VAT are required daily",
   "Please select the daily Shift & Period Report",
   "Please select the daily till export",
   "Daily upload complete",
   "Please select the weekly Cash Reconciliation file",
   "Please select the weekly FIS credit-card statement"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "daily_sales_uploads",
   "branches"
  ],
  "rpcs": [
   "replace_daily_sales_upload"
  ],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/table.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/dashboard/DailySalesUpload.tsx"
  ],
  "entry": "src/pages/dashboard/DailySalesUpload.tsx"
 },
 "/niza-safe": {
  "tabs": [],
  "buttons": [
   "Report a hazard",
   "View all →",
   "Create +",
   "Report +"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "Search documents, assessments"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "risk_assessments",
   "incidents",
   "safety_tasks"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/Home.tsx"
  ],
  "entry": "src/pages/niza-safe/Home.tsx"
 },
 "/niza-safe/risk-management": {
  "tabs": [
   "Risk Assessments",
   "COSHH",
   "Hazards",
   "Method Statements"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Preview",
   "Download",
   "Remove",
   "Download to View",
   "Create New",
   "Cancel",
   "Create",
   "Print",
   "Update"
  ],
  "dialogs": [
   "Create New",
   "View Details {selectedItem && ( Print )}",
   "Edit",
   "Delete this item?"
  ],
  "fields": [
   "View By:",
   "Organization",
   "Branch",
   "Title",
   "Description",
   "Hazard Description",
   "Control Measures",
   "Risk Level",
   "Chemical Name",
   "Storage Requirements",
   "Exposure Limits",
   "Location",
   "Priority",
   "Responsibilities",
   "Hazard",
   "Status",
   "Update Status",
   "Storage",
   "Attached Files"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Search",
   "Risk assessment title"
  ],
  "options": [
   "All Branches",
   "Low",
   "Medium",
   "High",
   "Draft",
   "Pending",
   "Approved"
  ],
  "menu": [],
  "toasts": [
   "Too many files",
   "File too large",
   "Upload failed",
   "Preview failed",
   "Download failed",
   "Password Changed",
   "Success",
   "Error",
   "Pop-up blocked"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "risk_assessments",
   "coshh_assessments",
   "hazard_reports",
   "method_statements"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/shared/FileAttachment.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/RiskManagement.tsx"
  ],
  "entry": "src/pages/niza-safe/RiskManagement.tsx"
 },
 "/niza-safe/incident-management": {
  "tabs": [
   "Accidents ( )",
   "Incidents ( )"
  ],
  "buttons": [
   "By Organization",
   "By Branch",
   "Preview",
   "Download",
   "Remove",
   "Download to View",
   "Report Incident",
   "Cancel",
   "Print"
  ],
  "dialogs": [
   "Report",
   "Details"
  ],
  "fields": [
   "View By:",
   "Organization",
   "Branch",
   "Incident Type",
   "Title",
   "Description",
   "Date",
   "Location Details",
   "Time of Incident",
   "Date & Time Reported",
   "Type",
   "Full Name *",
   "Job Title",
   "Address",
   "Phone",
   "Email",
   "Type of Injury *",
   "Body Part Injured",
   "Severity",
   "First aid was administered",
   "First Aider Name",
   "Hospital / A&E attended",
   "Immediate Action Taken",
   "Nature & Extent of Injuries",
   "Actions Could Have Prevented the Incident",
   "Status",
   "Location",
   "Victim Name",
   "Injury Type"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Search incidents",
   "Enter incident title",
   "Describe what happened",
   "Where did it happen?",
   "Specify",
   "Enter full name",
   "e.g., Sales Assistant",
   "Home address",
   "Phone number",
   "email@example.com",
   "Select injury type",
   "Select body part",
   "Name of person who provided first aid",
   "Describe what immediate actions were taken",
   "Describe the nature and extent of injuries",
   "Specify other action",
   "Witness 1 — Name",
   "Witness 1 — Contact",
   "Witness 2 — Name",
   "Witness 2 — Contact",
   "Other witness names (comma separated)",
   "Form Completed By",
   "Signature",
   "Approved By",
   "Position"
  ],
  "options": [
   "All Branches",
   "Accident",
   "Incident",
   "Cut / Laceration",
   "Bruise / Contusion",
   "Burn / Scald",
   "Sprain / Strain",
   "Fracture",
   "Dislocation",
   "Concussion",
   "Electric Shock",
   "Poisoning",
   "Other",
   "Head",
   "Face",
   "Eye",
   "Neck",
   "Shoulder",
   "Arm",
   "Hand / Wrist",
   "Finger",
   "Back",
   "Chest",
   "Leg",
   "Knee",
   "Ankle",
   "Foot",
   "Multiple Areas",
   "Minor - First aid only",
   "Moderate - Medical attention required",
   "Major - Hospital treatment required",
   "Fatal"
  ],
  "menu": [],
  "toasts": [
   "Too many files",
   "File too large",
   "Upload failed",
   "Preview failed",
   "Download failed",
   "Password Changed",
   "Error",
   "Success",
   "Pop-up blocked",
   "Accidents",
   "Incidents"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "incidents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "First Aid Given {(selectedIncident.medical_documents as any).first_aider_name && ` by $ `}",
   "Hospital/A&E Attended",
   "RIDDOR Reportable"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/shared/FileAttachment.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/IncidentManagement.tsx"
  ],
  "entry": "src/pages/niza-safe/IncidentManagement.tsx"
 },
 "/niza-safe/documents": {
  "tabs": [],
  "buttons": [
   "Cancel (Keep Document)",
   "Upload",
   "New Folder",
   "Go to root",
   "Upload Document",
   "Preview",
   "Download",
   "Delete",
   "Cancel",
   "Create",
   "Download to View"
  ],
  "dialogs": [
   "Delete Document Move to Bin",
   "Create a new folder",
   "Upload Safety Document",
   "Delete Folder"
  ],
  "fields": [
   "Folder name",
   "Colour",
   "Document Title",
   "File"
  ],
  "placeholders": [
   "Search documents",
   "Enter folder name",
   "Enter document title"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Error",
   "Success",
   "Moved to Recycle Bin"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "folders",
   "documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Move to Bin"
  ],
  "files": [
   "src/components/documents/DeleteDocumentConfirmDialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/SafeDocuments.tsx"
  ],
  "entry": "src/pages/niza-safe/SafeDocuments.tsx"
 },
 "/niza-safe/employees": {
  "tabs": [],
  "buttons": [
   "By Organization",
   "By Branch"
  ],
  "dialogs": [],
  "fields": [
   "View By:"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Name, Site, Job Title, Role"
  ],
  "options": [
   "All Branches",
   "Active ( )",
   "Pending",
   "All ( )"
  ],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Super Admin",
   "HR",
   "Store Account",
   "Employee",
   "Unassigned"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/SafeEmployees.tsx"
  ],
  "entry": "src/pages/niza-safe/SafeEmployees.tsx"
 },
 "/niza-safe/tasks": {
  "tabs": [],
  "buttons": [
   "By Organization",
   "By Branch",
   "Create Task",
   "Cancel",
   "Delete Task"
  ],
  "dialogs": [
   "Create Safety Task",
   "Task Details",
   "Delete Task"
  ],
  "fields": [
   "View By:",
   "Search",
   "Status",
   "Title",
   "Description",
   "Task Type",
   "Priority",
   "Due Date",
   "Assign To",
   "Branch/Site",
   "Attachments (optional)",
   "Type",
   "Task Attachments",
   "Completion Evidence (from Employee)"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "Search title",
   "Enter task title",
   "Describe the task",
   "Select employee"
  ],
  "options": [
   "All Branches",
   "All",
   "Assigned",
   "In Progress",
   "Completed",
   "General",
   "Risk Assessment",
   "COSHH Follow-up",
   "Hazard Corrective",
   "Incident Investigation",
   "Method Statement Review",
   "Low",
   "Medium",
   "High"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Error",
   "Success"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "safety_tasks",
   "documents"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "High",
   "Medium",
   "Low",
   "Completed",
   "In Progress",
   "Assigned"
  ],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-safe/Tasks.tsx"
  ],
  "entry": "src/pages/niza-safe/Tasks.tsx"
 },
 "/niza-finance": {
  "tabs": [
   "All Reports",
   "Comparison {selectedReports.length > 0 && `($ )`}"
  ],
  "buttons": [
   "Cancel",
   "Save Report",
   "Save",
   "Profit & Loss Calculator",
   "Compare",
   "Create First Report",
   "PDF"
  ],
  "dialogs": [
   "Applications",
   "Profit & Loss Calculator",
   "Name Your Report"
  ],
  "fields": [
   "Branch/Store Name",
   "Quarter/Period",
   "Report Name"
  ],
  "placeholders": [
   "Enter branch name",
   "e.g., Q1 2024 Financial Report"
  ],
  "options": [
   "Q1 2024 (Jan-Mar)",
   "Q2 2024 (Apr-Jun)",
   "Q3 2024 (Jul-Sep)",
   "Q4 2024 (Oct-Dec)",
   "Q1 2025 (Jan-Mar)",
   "Q2 2025 (Apr-Jun)"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Error",
   "Report Saved",
   "Report Deleted",
   "PDF Exported"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "financial_reports"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/dashboard/AppsDialog.tsx",
   "src/components/finance/ComparisonView.tsx",
   "src/components/finance/PLCalculatorDialog.tsx",
   "src/components/shared/AppRouteGuard.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/checkbox.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/NizaFinance.tsx"
  ],
  "entry": "src/pages/NizaFinance.tsx"
 },
 "/niza-elearning": {
  "tabs": [],
  "buttons": [
   "View All"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "courses",
   "course_progress",
   "elearning_certificates",
   "employee_learning_stats"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/Home.tsx"
  ],
  "entry": "src/pages/niza-elearning/Home.tsx"
 },
 "/niza-elearning/library": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "Search courses",
   "Category",
   "Template"
  ],
  "options": [
   "All Categories",
   "All Templates"
  ],
  "menu": [],
  "toasts": [],
  "tables": [
   "courses",
   "course_categories"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/elearning/GamificationElements.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/pages/niza-elearning/CourseLibrary.tsx"
  ],
  "entry": "src/pages/niza-elearning/CourseLibrary.tsx"
 },
 "/niza-elearning/my-courses": {
  "tabs": [
   "In Progress ( )",
   "Completed ( )",
   "Not Started ( )"
  ],
  "buttons": [
   "Browse Courses"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "course_progress",
   "employee_learning_stats"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Complete"
  ],
  "files": [
   "src/components/elearning/GamificationElements.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/tabs.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/MyCourses.tsx"
  ],
  "entry": "src/pages/niza-elearning/MyCourses.tsx"
 },
 "/niza-elearning/builder": {
  "tabs": [],
  "buttons": [
   "Upload",
   "URL",
   "Set",
   "Replace",
   "Remove",
   "Upload Image",
   "Add Item",
   "Add Block",
   "New Course",
   "Add Module",
   "Add Lesson",
   "Cancel",
   "Course",
   "Lesson"
  ],
  "dialogs": [
   "Add Module",
   "Delete ?"
  ],
  "fields": [
   "Course Thumbnail",
   "Course Title *",
   "Description",
   "Course Template *",
   "Gamification Settings",
   "Difficulty Level",
   "XP Reward (0 = auto)",
   "Passing Score (%)",
   "Duration (minutes)",
   "Category",
   "CPD Certificate on Completion",
   "Module Title *",
   "Lesson Title *",
   "Lesson Content"
  ],
  "placeholders": [
   "Paste image URL",
   "Caption (optional)",
   "Bullet point",
   "Video embed URL (YouTube, Vimeo)",
   "Upload a course thumbnail image",
   "e.g., CPD: Workplace Safety Training",
   "Course description",
   "Auto-calculated",
   "Select category",
   "e.g., Introduction",
   "e.g., Understanding Risks"
  ],
  "options": [
   "No Category"
  ],
  "menu": [],
  "toasts": [
   "Please select an image file",
   "Image must be under 10MB",
   "Image uploaded",
   "Password Changed",
   "Course title is required",
   "Course created",
   "Course updated",
   "Module added",
   "Lesson updated",
   "Lesson added"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "courses",
   "course_categories",
   "course_modules",
   "course_lessons"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Published",
   "Archived",
   "Draft",
   "lessons"
  ],
  "files": [
   "src/components/elearning/GamificationElements.tsx",
   "src/components/elearning/ImageUploadBlock.tsx",
   "src/components/elearning/LessonContentEditor.tsx",
   "src/components/ui/alert-dialog.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/CourseBuilder.tsx"
  ],
  "entry": "src/pages/niza-elearning/CourseBuilder.tsx"
 },
 "/niza-elearning/course/:courseId": {
  "tabs": [],
  "buttons": [
   "Back",
   "Next",
   "Begin Course",
   "Previous",
   "Complete + XP"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Course started! Good luck!",
   "Course completed! Achievement unlocked!"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "courses",
   "course_modules",
   "course_lessons",
   "course_progress",
   "lesson_progress",
   "certificate_designs",
   "elearning_certificates",
   "employee_learning_stats"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Lesson of",
   "Completed",
   "Interactive",
   "+5 XP",
   "Microlearning",
   "Lesson",
   "Completed -- + XP Earned",
   "Complete",
   "min",
   "modules",
   "lessons",
   "XP total",
   "Certificate"
  ],
  "files": [
   "src/components/elearning/GamificationElements.tsx",
   "src/components/elearning/templates/ClassicTemplate.tsx",
   "src/components/elearning/templates/InteractiveTemplate.tsx",
   "src/components/elearning/templates/MicrolearningTemplate.tsx",
   "src/components/elearning/templates/StepByStepTemplate.tsx",
   "src/components/elearning/templates/VisualTemplate.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/CourseViewer.tsx"
  ],
  "entry": "src/pages/niza-elearning/CourseViewer.tsx"
 },
 "/niza-elearning/assigned": {
  "tabs": [],
  "buttons": [
   "Assign Course",
   "Unassign course",
   "Cancel",
   "Assign"
  ],
  "dialogs": [
   "Assign Course"
  ],
  "fields": [
   "Course *",
   "Assign To",
   "Employee",
   "Department",
   "Due Date (optional)"
  ],
  "placeholders": [
   "Select course",
   "Select employee",
   "e.g., Sales"
  ],
  "options": [
   "Individual Employee",
   "Department",
   "Branch",
   "All Employees"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Select a course",
   "Course assigned successfully",
   "Course unassigned successfully"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "course_assignments",
   "course_progress",
   "courses"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "min",
   "Mandatory",
   "Due:",
   "Individual",
   "Dept:",
   "Branch",
   "All Employees"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/AssignedCourses.tsx"
  ],
  "entry": "src/pages/niza-elearning/AssignedCourses.tsx"
 },
 "/niza-elearning/certificates": {
  "tabs": [
   "Certificates ( )",
   "Certificate Designer"
  ],
  "buttons": [
   "New Design",
   "Edit",
   "Cancel",
   "PNG",
   "PDF",
   "View & Download"
  ],
  "dialogs": [
   "Certificate Preview"
  ],
  "fields": [
   "Design Name",
   "Border Style",
   "Font",
   "Border Color",
   "Accent Color",
   "Background",
   "Text Color",
   "Show Logo",
   "Show Signature",
   "Signature Name",
   "Signature Title",
   "Footer Text",
   "Live Preview"
  ],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Design updated",
   "Design created",
   "Failed to save design",
   "Design deleted",
   "Default design updated",
   "Certificate downloaded as PNG",
   "Certificate downloaded as PDF",
   "Password Changed"
  ],
  "tables": [
   "certificate_designs",
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "elearning_certificates"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Certificate"
  ],
  "files": [
   "src/components/elearning/CertificateDesigner.tsx",
   "src/components/elearning/CertificatePreview.tsx",
   "src/components/elearning/CertificatePreview.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/Certificates.tsx"
  ],
  "entry": "src/pages/niza-elearning/Certificates.tsx"
 },
 "/niza-elearning/assessments": {
  "tabs": [],
  "buttons": [
   "New Assessment",
   "Manage Questions",
   "Add Question",
   "Cancel",
   "Create"
  ],
  "dialogs": [
   "Create Assessment",
   "Add Question"
  ],
  "fields": [
   "Course *",
   "Title",
   "Passing Score (%)",
   "Max Attempts",
   "Question Type",
   "Question *",
   "Options",
   "Correct Answer",
   "Explanation"
  ],
  "placeholders": [
   "Select course",
   "Why this is correct"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Select a course",
   "Assessment created",
   "Question added"
  ],
  "tables": [
   "course_assessments",
   "courses",
   "assessment_questions"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Pass: %",
   "Attempts:",
   "pts"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-elearning/Assessments.tsx"
  ],
  "entry": "src/pages/niza-elearning/Assessments.tsx"
 },
 "/niza-elearning/analytics": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "course_progress",
   "elearning_certificates",
   "course_assignments",
   "courses"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/progress.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/LearningAnalytics.tsx"
  ],
  "entry": "src/pages/niza-elearning/LearningAnalytics.tsx"
 },
 "/niza-elearning/settings": {
  "tabs": [],
  "buttons": [
   "Add Category",
   "Cancel",
   "Add"
  ],
  "dialogs": [
   "Add Category"
  ],
  "fields": [
   "Category Name"
  ],
  "placeholders": [
   "e.g., Health & Safety"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Learning mode updated",
   "Category added",
   "Category deleted"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "learning_settings",
   "course_categories"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Active"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-elearning/LearningSettings.tsx"
  ],
  "entry": "src/pages/niza-elearning/LearningSettings.tsx"
 },
 "/niza-templates": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-templates/Home.tsx"
  ],
  "entry": "src/pages/niza-templates/Home.tsx"
 },
 "/niza-templates/id-cards": {
  "tabs": [
   "ID Cards",
   "Visitor Passes"
  ],
  "buttons": [
   "Create New",
   "Upload Photo",
   "Remove",
   "PNG",
   "JPG",
   "PDF"
  ],
  "dialogs": [
   "Create"
  ],
  "fields": [
   "Template",
   "Orientation",
   "Text Alignment",
   "Photo",
   "Full Name",
   "Employee ID",
   "Designation",
   "Department",
   "Blood Group",
   "Emergency Contact",
   "Visitor Name",
   "Badge Number",
   "Company",
   "Visit Purpose",
   "Host Name",
   "Escort Required",
   "Valid From",
   "Valid Until",
   "Preview"
  ],
  "placeholders": [
   "John Smith",
   "EMP-0001",
   "Software Engineer",
   "Engineering",
   "O+",
   "Jane Doe",
   "V-001",
   "ABC Corporation",
   "Business Meeting"
  ],
  "options": [
   "Vertical",
   "Horizontal",
   "Left",
   "Center",
   "Right",
   "No",
   "Yes"
  ],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/pages/niza-templates/IDCards.tsx"
  ],
  "entry": "src/pages/niza-templates/IDCards.tsx"
 },
 "/niza-templates/business-cards": {
  "tabs": [],
  "buttons": [
   "Create Business Card",
   "PNG",
   "JPG",
   "Download PDF"
  ],
  "dialogs": [
   "Create Business Card"
  ],
  "fields": [
   "Template",
   "Text Alignment",
   "Photo (Optional)",
   "Full Name",
   "Designation",
   "Organization",
   "Branch",
   "Email",
   "Phone",
   "Mobile",
   "Website"
  ],
  "placeholders": [
   "John Doe",
   "CEO",
   "Company Name",
   "Head Office",
   "john@company.com",
   "www.company.com"
  ],
  "options": [
   "Left",
   "Center",
   "Right"
  ],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/pages/niza-templates/BusinessCards.tsx"
  ],
  "entry": "src/pages/niza-templates/BusinessCards.tsx"
 },
 "/niza-templates/invoices": {
  "tabs": [
   "Header",
   "Details",
   "Items",
   "Footer"
  ],
  "buttons": [
   "Saved Configs{savedConfigs.length > 0 ? ` ($ )` : ''}",
   "Create Invoice",
   "Add Item",
   "Cancel",
   "Save Config",
   "PNG",
   "Download PDF",
   "Delete"
  ],
  "dialogs": [
   "Configure Invoice",
   "Saved Invoice Configs"
  ],
  "fields": [
   "Config Name (for saving)",
   "Template Style",
   "Company Name",
   "Branch Name",
   "Address",
   "Phone",
   "Email",
   "Website",
   "Registration Number",
   "VAT Number",
   "Invoice Number",
   "Invoice Date",
   "Due Date",
   "Customer Name",
   "Customer Address",
   "VAT Rate (%)",
   "Description",
   "Qty",
   "Price (£)",
   "Bank Name",
   "Account Number",
   "Sort Code",
   "Payment Terms",
   "Footer Note"
  ],
  "placeholders": [
   "e.g. Main Office Invoice",
   "Your Company Ltd",
   "Head Office",
   "info@company.com",
   "www.company.com",
   "GB123456789",
   "INV-0001",
   "Customer Name",
   "Item description",
   "Your Bank",
   "Payment due within 30 days",
   "Thank you for your business"
  ],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-templates/Invoices.tsx"
  ],
  "entry": "src/pages/niza-templates/Invoices.tsx"
 },
 "/niza-templates/letterhead": {
  "tabs": [
   "Header",
   "Content",
   "Footer"
  ],
  "buttons": [
   "Saved Configs{savedConfigs.length > 0 ? ` ($ )` : ''}",
   "Create Letterhead",
   "Cancel",
   "Save Config",
   "PNG",
   "Download PDF",
   "Delete"
  ],
  "dialogs": [
   "Configure Letterhead",
   "Saved Letterheads"
  ],
  "fields": [
   "Letterhead Name",
   "Template Style",
   "Company Name",
   "Branch Name",
   "Address",
   "Tagline",
   "Phone",
   "Email",
   "Website",
   "Letter Content",
   "Registration Number",
   "VAT Number",
   "Footer Text",
   "Footer Note"
  ],
  "placeholders": [
   "e.g. Main Office Letterhead",
   "Your Company Ltd",
   "Head Office",
   "Your trusted business partner",
   "info@company.com",
   "www.company.com",
   "GB123456789",
   "Registered in England & Wales",
   "Confidential"
  ],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-templates/Letterhead.tsx"
  ],
  "entry": "src/pages/niza-templates/Letterhead.tsx"
 },
 "/niza-templates/gift-cards": {
  "tabs": [
   "Internal Cards ( )",
   "External Provider Cards ( )"
  ],
  "buttons": [
   "Create Gift Card",
   "Create Internal Gift Card",
   "Add External Gift Card",
   "PNG",
   "JPG",
   "PDF",
   "Gift Card"
  ],
  "dialogs": [],
  "fields": [
   "Card Source",
   "Provider",
   "Provider Name *",
   "Provider URL (optional)",
   "Title/Description",
   "Employee Name",
   "Value (£)",
   "Card Code/Number",
   "Valid Until",
   "Notes (optional)",
   "Template",
   "Card Type",
   "Title",
   "Discount",
   "Code"
  ],
  "placeholders": [
   "Search by title, employee, or provider",
   "Select provider",
   "Enter provider name",
   "https://",
   "e.g., Christmas Bonus Gift Card",
   "Enter employee name",
   "e.g., 50",
   "Gift card code",
   "Any additional notes",
   "e.g., Birthday Gift Card",
   "e.g., 20%",
   "Auto-generated if empty"
  ],
  "options": [
   "Internal (Create your own)",
   "External Provider (Amazon, etc.)",
   "Gradient Party",
   "Elegant Gold",
   "Festive Celebration",
   "Birthday",
   "Reward",
   "Holiday",
   "Custom"
  ],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-templates/GiftCards.tsx"
  ],
  "entry": "src/pages/niza-templates/GiftCards.tsx"
 },
 "/niza-templates/email-signature": {
  "tabs": [],
  "buttons": [
   "Copy HTML Code",
   "Download as PNG"
  ],
  "dialogs": [],
  "fields": [
   "Template Style",
   "Profile Photo",
   "Full Name",
   "Designation",
   "Company Name",
   "Email Address",
   "Phone Number",
   "Dimensions"
  ],
  "placeholders": [
   "John Doe",
   "Director",
   "Your Company Ltd",
   "john@company.com"
  ],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/pages/niza-templates/EmailSignature.tsx"
  ],
  "entry": "src/pages/niza-templates/EmailSignature.tsx"
 },
 "/niza-templates/brand-settings": {
  "tabs": [],
  "buttons": [
   "Add Color",
   "Add First Color",
   "Cancel"
  ],
  "dialogs": [
   "Add Brand Color"
  ],
  "fields": [
   "Color Name",
   "Color"
  ],
  "placeholders": [
   "e.g., Primary Blue, Accent Green"
  ],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/pages/niza-templates/BrandSettings.tsx"
  ],
  "entry": "src/pages/niza-templates/BrandSettings.tsx"
 },
 "/niza-templates/shared": {
  "tabs": [],
  "buttons": [
   "Share Template",
   "Share First Template",
   "Folders",
   "Remove file",
   "Cancel"
  ],
  "dialogs": [
   "Share Template with Stores",
   "Configure Template Types"
  ],
  "fields": [
   "Template Title *",
   "Description",
   "Template Type",
   "Share With",
   "All Stores",
   "Specific Organization (all branches)",
   "Specific Branch",
   "Select Organization",
   "Select Branch",
   "Template File (Optional)"
  ],
  "placeholders": [
   "Enter template title",
   "Describe this template",
   "Select organization",
   "Select branch",
   "New type name (e.g. Poster)"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Type added",
   "Updated",
   "Deleted"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/templates/ShareTemplateDialog.tsx",
   "src/components/templates/SharedTemplatesPanel.tsx",
   "src/components/templates/TemplateTypeManager.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-templates/SharedTemplates.tsx"
  ],
  "entry": "src/pages/niza-templates/SharedTemplates.tsx"
 },
 "/niza-templates/store-hr": {
  "tabs": [],
  "buttons": [
   "By Organization",
   "By Branch",
   "View",
   "Download",
   "Folders",
   "Download File"
  ],
  "dialogs": [
   "Configure Template Types"
  ],
  "fields": [
   "View By:"
  ],
  "placeholders": [
   "Select Organization",
   "Select Branch",
   "New type name (e.g. Poster)"
  ],
  "options": [
   "All Branches"
  ],
  "menu": [],
  "toasts": [
   "Type added",
   "Updated",
   "Deleted",
   "Password Changed"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "organizations",
   "branches",
   "store_templates"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/filters/OrgBranchFilter.tsx",
   "src/components/templates/TemplateTypeManager.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/switch.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-templates/StoreHRTemplates.tsx"
  ],
  "entry": "src/pages/niza-templates/StoreHRTemplates.tsx"
 },
 "/niza-analysis": {
  "tabs": [
   "Date range / Month",
   "Single day"
  ],
  "buttons": [
   "This month",
   "Last month",
   "Branch Cash Summary (Excel)",
   "Xero Sales CSV"
  ],
  "dialogs": [],
  "fields": [
   "From",
   "To",
   "Day",
   "Branch"
  ],
  "placeholders": [],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [
   "No rows to export",
   "No Co-op Fuel rows in range"
  ],
  "tables": [
   "branches",
   "daily_sales_uploads",
   "niza_branch_categories",
   "niza_invoices"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/pages/niza-analysis/Home.tsx",
   "src/pages/niza-analysis/XeroExport.tsx"
  ],
  "entry": "src/pages/niza-analysis/Home.tsx"
 },
 "/niza-analysis/daily-sales": {
  "tabs": [],
  "buttons": [
   "Edit",
   "Download original",
   "Delete"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Updated",
   "No file"
  ],
  "tables": [
   "daily_sales_uploads"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/DailySalesAdmin.tsx"
  ],
  "entry": "src/pages/niza-analysis/DailySalesAdmin.tsx"
 },
 "/niza-analysis/branch-formats": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "Not configured"
  ],
  "options": [
   "Not configured"
  ],
  "menu": [],
  "toasts": [
   "Format updated"
  ],
  "tables": [
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/card.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/BranchFormats.tsx"
  ],
  "entry": "src/pages/niza-analysis/BranchFormats.tsx"
 },
 "/niza-analysis/xero-export": {
  "tabs": [
   "Date range / Month",
   "Single day"
  ],
  "buttons": [
   "This month",
   "Last month",
   "Branch Cash Summary (Excel)",
   "Xero Sales CSV"
  ],
  "dialogs": [],
  "fields": [
   "From",
   "To",
   "Day",
   "Branch"
  ],
  "placeholders": [],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [
   "No rows to export",
   "No Co-op Fuel rows in range"
  ],
  "tables": [
   "branches",
   "daily_sales_uploads",
   "niza_branch_categories",
   "niza_invoices"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/pages/niza-analysis/XeroExport.tsx"
  ],
  "entry": "src/pages/niza-analysis/XeroExport.tsx"
 },
 "/niza-analysis/category-alerts": {
  "tabs": [],
  "buttons": [
   "Map",
   "Ignore"
  ],
  "dialogs": [],
  "fields": [
   "Map to"
  ],
  "placeholders": [
   "Pick code",
   "CODE"
  ],
  "options": [
   "Open",
   "Resolved",
   "All",
   "Custom code…"
  ],
  "menu": [],
  "toasts": [
   "Pick or enter a category code first"
  ],
  "tables": [
   "niza_category_alerts",
   "niza_branch_categories"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/pages/niza-analysis/CategoryAlerts.tsx"
  ],
  "entry": "src/pages/niza-analysis/CategoryAlerts.tsx"
 },
 "/niza-analysis/email-agents": {
  "tabs": [
   "Basic",
   "Mailbox",
   "AI",
   "Advanced"
  ],
  "buttons": [
   "Refresh",
   "New agent",
   "Configure",
   "Add",
   "Map",
   "Cancel",
   "Save agent"
  ],
  "dialogs": [],
  "fields": [
   "Cron schedule",
   "Max emails per run",
   "Name",
   "Branch (optional)",
   "Active",
   "Paused (skips runs but keeps history)",
   "Quick presets",
   "Type",
   "Folder",
   "IMAP host",
   "Port",
   "Email",
   "App password",
   "Use TLS (recommended)",
   "Provider",
   "Model",
   "Temperature ( )",
   "Prompt override (optional)",
   "Attachment types (comma-separated)",
   "Subject keywords (any-of, comma-separated)",
   "Sender filters (any-of, comma-separated)"
  ],
  "placeholders": [
   "value",
   "e.g. 0 */2 * * *",
   "CSV column header",
   "e.g. Shepherd's Bush supplier mailbox",
   "INBOX",
   "imap.zoho.eu",
   "App-specific password",
   "Select model",
   "Override the default invoice-extraction system prompt",
   "pdf, jpg, png",
   "invoice, statement, receipt",
   "@supplier.co.uk, billing@"
  ],
  "options": [
   "All branches",
   "Webmail / IMAP (Zoho, cPanel)",
   "Outlook / Microsoft 365",
   "Gmail",
   "OpenAI",
   "Google Gemini"
  ],
  "menu": [],
  "toasts": [
   "Name is required",
   "Agent saved"
  ],
  "tables": [
   "niza_email_agents",
   "branches",
   "niza_agent_rules",
   "niza_agent_field_mappings",
   "niza_email_agent_runs",
   "niza_invoices"
  ],
  "rpcs": [],
  "functions": [
   "niza-email-agent-run"
  ],
  "badges": [
   "Paused",
   "On",
   "Off",
   "{selected.ai_model ? ` · $ ` : ''}",
   "required",
   "customized",
   "enabled",
   "disabled",
   "Active",
   "Inactive",
   "Yes",
   "No"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/separator.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-analysis/EmailAgents.tsx"
  ],
  "entry": "src/pages/niza-analysis/EmailAgents.tsx"
 },
 "/niza-analysis/settings": {
  "tabs": [],
  "buttons": [
   "Save alerts",
   "Add",
   "Save"
  ],
  "dialogs": [],
  "fields": [
   "Organization",
   "Variance threshold (£)",
   "Missing-day alert",
   "New-category alert",
   "Recipients"
  ],
  "placeholders": [
   "ops@brand.co.uk",
   "Preset name",
   "model",
   "temperature",
   "custom prompt (optional)"
  ],
  "options": [
   "Xero CSV",
   "Excel Branch Cash",
   "Custom",
   "OpenAI",
   "Gemini"
  ],
  "menu": [],
  "toasts": [
   "Alert settings saved",
   "Enter a valid email",
   "Name required",
   "Config must be valid JSON",
   "Preset added"
  ],
  "tables": [
   "organizations",
   "branches",
   "niza_alert_settings",
   "niza_export_presets",
   "niza_ai_settings",
   "niza_branch_categories"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "categories"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/switch.tsx",
   "src/components/ui/textarea.tsx",
   "src/pages/niza-analysis/AnalysisSettings.tsx"
  ],
  "entry": "src/pages/niza-analysis/AnalysisSettings.tsx"
 },
 "/niza-analysis/supplier-ledger": {
  "tabs": [],
  "buttons": [
   "Export CSV"
  ],
  "dialogs": [],
  "fields": [
   "Search supplier",
   "Branch"
  ],
  "placeholders": [
   "Type to filter…"
  ],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [],
  "tables": [
   "niza_invoices",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/SupplierLedger.tsx"
  ],
  "entry": "src/pages/niza-analysis/SupplierLedger.tsx"
 },
 "/niza-analysis/variance": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [
   "Branch",
   "From",
   "To",
   "Threshold (£)"
  ],
  "placeholders": [],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [],
  "tables": [
   "branches",
   "niza_alert_settings",
   "daily_reports"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Flagged",
   "OK"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/VarianceDashboard.tsx"
  ],
  "entry": "src/pages/niza-analysis/VarianceDashboard.tsx"
 },
 "/niza-analysis/category-mappings": {
  "tabs": [],
  "buttons": [
   "New mapping",
   "Cancel",
   "Save"
  ],
  "dialogs": [],
  "fields": [
   "Search",
   "Scope",
   "Till category",
   "Xero account code",
   "Account name",
   "Tax rate",
   "Branch",
   "Notes"
  ],
  "placeholders": [
   "Till category or Xero code…",
   "e.g. BAKERY",
   "Sales – Bakery"
  ],
  "options": [
   "All",
   "Global (no branch)",
   "Global (all branches)"
  ],
  "menu": [],
  "toasts": [
   "Till category and Xero code required",
   "Saved"
  ],
  "tables": [
   "niza_category_mappings",
   "branches"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/dialog.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/CategoryMappings.tsx"
  ],
  "entry": "src/pages/niza-analysis/CategoryMappings.tsx"
 },
 "/niza-analysis/branch-performance": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [
   "Period"
  ],
  "placeholders": [],
  "options": [
   "Last 7 days",
   "Last 30 days",
   "Year to date"
  ],
  "menu": [],
  "toasts": [],
  "tables": [
   "branches",
   "daily_reports"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/pages/niza-analysis/BranchPerformance.tsx"
  ],
  "entry": "src/pages/niza-analysis/BranchPerformance.tsx"
 },
 "/niza-analysis/data-flow": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/card.tsx",
   "src/pages/niza-analysis/DataFlowchart.tsx"
  ],
  "entry": "src/pages/niza-analysis/DataFlowchart.tsx"
 },
 "/niza-analysis/live-preview": {
  "tabs": [
   "SALE",
   "CASH SUM1",
   "C.CARD",
   "MY INPUT"
  ],
  "buttons": [
   "Approve Output",
   "Flag to Top Management",
   "Resolve & Approve (Management)",
   "Download XLSX"
  ],
  "dialogs": [],
  "fields": [
   "From",
   "To",
   "Branch"
  ],
  "placeholders": [
   "Review notes / reason for flagging (visible to top management)"
  ],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [
   "Add a note describing the unresolved problem before flagging",
   "Password Changed",
   "No edits to save",
   "No Co-op rows in range",
   "Output must be approved by the Accounts Assistant before download"
  ],
  "tables": [
   "niza_output_reviews",
   "niza_output_edit_audit",
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "branches",
   "daily_sales_uploads"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/niza-analysis/OutputReviewPanel.tsx",
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/tabs.tsx",
   "src/components/ui/textarea.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-analysis/LivePreview.tsx"
  ],
  "entry": "src/pages/niza-analysis/LivePreview.tsx"
 },
 "/niza-analysis/uploaded-files": {
  "tabs": [],
  "buttons": [
   "Download",
   "Delete"
  ],
  "dialogs": [],
  "fields": [
   "From",
   "To",
   "Branch"
  ],
  "placeholders": [],
  "options": [
   "All branches"
  ],
  "menu": [],
  "toasts": [
   "Password Changed",
   "No file attached",
   "Input file deleted — it can be uploaded again"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles",
   "branches",
   "daily_sales_uploads"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-analysis/UploadedFiles.tsx"
  ],
  "entry": "src/pages/niza-analysis/UploadedFiles.tsx"
 },
 "/niza-analysis/formulas": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/ui/accordion.tsx",
   "src/components/ui/card.tsx",
   "src/pages/niza-analysis/Formulas.tsx"
  ],
  "entry": "src/pages/niza-analysis/Formulas.tsx"
 },
 "/niza-fuel": {
  "tabs": [
   "Postcode or city",
   "Latitude / longitude",
   "Saved locations",
   "Charts"
  ],
  "buttons": [
   "Refresh charts",
   "Try again",
   "Add a saved location",
   "Cancel",
   "Add location",
   "Add your first location",
   "Reload prices",
   "Edit",
   "Delete",
   "Search",
   "Use my location",
   "Save this search"
  ],
  "dialogs": [],
  "fields": [
   "Name",
   "Postcode or city",
   "Latitude",
   "Longitude",
   "Radius",
   "Fuel",
   "Sort by",
   "Show"
  ],
  "placeholders": [
   "e.g. Leeds shop, Head office",
   "e.g. LS1 4AP or Leeds"
  ],
  "options": [
   "mile",
   "Cheapest first",
   "Nearest first",
   "stations"
  ],
  "menu": [],
  "toasts": [
   "Give this location a name",
   "Location updated",
   "Location saved",
   "Location deleted",
   "This browser cannot share your location",
   "Saved. It is now on the \"Saved locations\" tab"
  ],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/niza-fuel/FuelCharts.tsx",
   "src/components/niza-fuel/SavedLocationDialog.tsx",
   "src/components/niza-fuel/SavedLocations.tsx",
   "src/components/niza-fuel/StationResults.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/input.tsx",
   "src/components/ui/label.tsx",
   "src/components/ui/select.tsx",
   "src/components/ui/table.tsx",
   "src/components/ui/tabs.tsx",
   "src/pages/niza-fuel/Stations.tsx"
  ],
  "entry": "src/pages/niza-fuel/Stations.tsx"
 },
 "/niza-fuel/data": {
  "tabs": [],
  "buttons": [
   "Check for new data",
   "Update again anyway"
  ],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [
   "Password Changed",
   "Already up to date: nothing new has been published anything new"
  ],
  "tables": [
   "profiles",
   "user_roles",
   "employees",
   "custom_roles"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Up to date",
   "Updating…",
   "Last update failed",
   "Not loaded yet"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/card.tsx",
   "src/contexts/AuthContext.tsx",
   "src/pages/niza-fuel/DataStatus.tsx"
  ],
  "entry": "src/pages/niza-fuel/DataStatus.tsx"
 },
 "/verify-certificate/:token": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [
   "elearning_certificates"
  ],
  "rpcs": [],
  "functions": [],
  "badges": [
   "Verified Certificate"
  ],
  "files": [
   "src/components/ui/badge.tsx",
   "src/components/ui/card.tsx",
   "src/components/ui/niza-loader.tsx",
   "src/pages/VerifyCertificate.tsx"
  ],
  "entry": "src/pages/VerifyCertificate.tsx"
 },
 "/reset-password": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [
   "you@company.com",
   "Enter new password",
   "Confirm new password"
  ],
  "options": [],
  "menu": [],
  "toasts": [
   "Validation Error",
   "Could not send code",
   "Code sent",
   "Could not update password",
   "Password updated"
  ],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/components/auth/CodeVerification.tsx",
   "src/components/auth/OtpInput.tsx",
   "src/components/ui/button.tsx",
   "src/components/ui/input.tsx",
   "src/pages/ResetPassword.tsx"
  ],
  "entry": "src/pages/ResetPassword.tsx"
 },
 "/*": {
  "tabs": [],
  "buttons": [],
  "dialogs": [],
  "fields": [],
  "placeholders": [],
  "options": [],
  "menu": [],
  "toasts": [],
  "tables": [],
  "rpcs": [],
  "functions": [],
  "badges": [],
  "files": [
   "src/pages/NotFound.tsx"
  ],
  "entry": "src/pages/NotFound.tsx"
 }
};
