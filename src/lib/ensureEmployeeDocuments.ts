import { supabase } from '@/integrations/supabase/client';
import {
  buildApplicationFormPdf,
  buildStarterChecklistPdf,
  buildBankDetailsPdf,
} from '@/lib/onboardingPdfs';
import { isFormComplete } from '@/lib/onboardingRules';

/**
 * Finds or creates the employee's folder inside the Company Documents hierarchy:
 * Company Documents → [Organization Folder] → [Branch Folder] → [Employee Name Folder]
 */
export async function getOrCreateEmployeeFolder(
  employeeId: string,
  employeeData?: any,
  uploadedBy?: string
): Promise<string | null> {
  try {
    // 1. Resolve full employee data, branch and organization
    let employee = employeeData;
    if (!employee || !employee.first_name || !employee.branches?.name || !employee.organizations?.name) {
      const { data: empRecord } = await supabase
        .from('employees')
        .select('*, organizations(id, name), branches(id, name)')
        .eq('id', employeeId)
        .maybeSingle();
      if (empRecord) {
        employee = empRecord;
      }
    }

    if (!employee) return null;

    const empName = `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || 'Employee';

    // 1. Find or create root folder (finds root even if renamed to "Employee Documents", etc.)
    let rootFolderId: string | null = null;
    let currentPath = 'Company Documents';

    const { data: rootFolder } = await supabase
      .from('folders')
      .select('id, path, name')
      .or('folder_type.eq.root,parent_id.is.null')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (rootFolder) {
      rootFolderId = rootFolder.id;
      currentPath = rootFolder.path || rootFolder.name || 'Company Documents';
    } else {
      const { data: newRoot } = await supabase
        .from('folders')
        .insert({
          name: 'Company Documents',
          path: 'Company Documents',
          folder_type: 'root',
          created_by: uploadedBy || null,
        })
        .select('id')
        .maybeSingle();
      rootFolderId = newRoot?.id || null;
    }

    let parentFolderId = rootFolderId;

    // Direct resolution of branch and organization from DB to guarantee accurate names
    let branchName = employee.branches?.name;
    let branchId = employee.branch_id || employee.branches?.id;
    let orgName = employee.organizations?.name;
    let orgId = employee.organization_id || employee.organizations?.id;

    if (branchId && (!branchName || !orgName)) {
      const { data: branchRecord } = await supabase
        .from('branches')
        .select('id, name, organization_id, organizations(id, name)')
        .eq('id', branchId)
        .maybeSingle();
      if (branchRecord) {
        branchName = branchRecord.name;
        if (!orgName && branchRecord.organizations) {
          orgName = (branchRecord.organizations as any)?.name;
          orgId = branchRecord.organization_id || (branchRecord.organizations as any)?.id;
        }
      }
    }

    if (orgId && !orgName) {
      const { data: orgRecord } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('id', orgId)
        .maybeSingle();
      if (orgRecord) {
        orgName = orgRecord.name;
      }
    }

    // 2. Find or create Organization Folder (if org exists)
    if (orgName && parentFolderId) {
      let orgFolderId: string | null = null;
      const { data: existingOrgFolder } = await supabase
        .from('folders')
        .select('id, path')
        .eq('parent_id', parentFolderId)
        .eq('name', orgName)
        .maybeSingle();

      if (existingOrgFolder) {
        orgFolderId = existingOrgFolder.id;
        currentPath = existingOrgFolder.path;
      } else {
        const orgPath = `${currentPath}/${orgName}`;
        const { data: newOrgFolder } = await supabase
          .from('folders')
          .insert({
            name: orgName,
            path: orgPath,
            parent_id: parentFolderId,
            folder_type: 'organization',
            organization_id: orgId || null,
            created_by: uploadedBy || null,
          })
          .select('id')
          .maybeSingle();

        if (newOrgFolder) {
          orgFolderId = newOrgFolder.id;
          currentPath = orgPath;
        }
      }

      if (orgFolderId) {
        parentFolderId = orgFolderId;
      }
    }

    // 3. Find or create Branch Folder (if branch exists)
    if (branchName && parentFolderId) {
      let branchFolderId: string | null = null;
      const { data: existingBranchFolder } = await supabase
        .from('folders')
        .select('id, path')
        .eq('parent_id', parentFolderId)
        .eq('name', branchName)
        .maybeSingle();

      if (existingBranchFolder) {
        branchFolderId = existingBranchFolder.id;
        currentPath = existingBranchFolder.path;
      } else {
        const branchPath = `${currentPath}/${branchName}`;
        const { data: newBranchFolder } = await supabase
          .from('folders')
          .insert({
            name: branchName,
            path: branchPath,
            parent_id: parentFolderId,
            folder_type: 'branch',
            branch_id: branchId || null,
            organization_id: orgId || null,
            created_by: uploadedBy || null,
          })
          .select('id')
          .maybeSingle();

        if (newBranchFolder) {
          branchFolderId = newBranchFolder.id;
          currentPath = branchPath;
        }
      }

      if (branchFolderId) {
        parentFolderId = branchFolderId;
      }
    }

    // Guard: An employee folder should NEVER be placed directly under the root folder
    if (parentFolderId === rootFolderId) {
      console.warn(`[getOrCreateEmployeeFolder] Unable to resolve branch/organization for employee ${empName}. Avoiding placing employee folder at root.`);
    }

    // 4. Find or create Employee Folder under parent folder
    let existingEmpFolder: any = null;
    if (employeeId) {
      const { data } = await supabase
        .from('folders')
        .select('id, parent_id, path')
        .eq('folder_type', 'employee')
        .eq('employee_id', employeeId)
        // More than one folder must not look like none, or yet another would be created
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      existingEmpFolder = data;
    }

    if (!existingEmpFolder && parentFolderId && parentFolderId !== rootFolderId) {
      const { data } = await supabase
        .from('folders')
        .select('id, parent_id, path')
        .eq('parent_id', parentFolderId)
        .eq('name', empName)
        // Never take over the folder of another employee with the same name
        .is('employee_id', null)
        .limit(1)
        .maybeSingle();
      existingEmpFolder = data;
      if (existingEmpFolder && employeeId) {
        await supabase
          .from('folders')
          .update({ employee_id: employeeId })
          .eq('id', existingEmpFolder.id);
      }
    }

    if (existingEmpFolder) {
      // If employee was transferred to a new branch (or previously misplaced at root level), cleanly move the folder
      if (parentFolderId && parentFolderId !== rootFolderId && existingEmpFolder.parent_id !== parentFolderId) {
        const employeeFolderPath = `${currentPath}/${empName}`;
        await supabase
          .from('folders')
          .update({
            parent_id: parentFolderId,
            branch_id: branchId || null,
            organization_id: orgId || null,
            path: employeeFolderPath,
          })
          .eq('id', existingEmpFolder.id);
      }
      return existingEmpFolder.id;
    }

    // If parentFolderId is still root, fallback to any available branch or create a General folder rather than root
    if (parentFolderId === rootFolderId) {
      return null;
    }

    const employeeFolderPath = `${currentPath}/${empName}`;
    const { data: newEmpFolder, error: createErr } = await supabase
      .from('folders')
      .insert({
        name: empName,
        path: employeeFolderPath,
        parent_id: parentFolderId,
        folder_type: 'employee',
        employee_id: employeeId,
        branch_id: branchId || null,
        organization_id: orgId || null,
        created_by: uploadedBy || null,
      })
      .select('id')
      .single();

    if (createErr) {
      console.error('Failed to create employee folder:', createErr);
      return null;
    }

    return newEmpFolder?.id || null;
  } catch (err) {
    console.error('getOrCreateEmployeeFolder error:', err);
    return null;
  }
}

/**
 * Ensures that all 3 onboarding documents (Application Form, Starter Checklist, Bank Details)
 * exist for the specified employee and are assigned to their Company Documents folder.
 * A missing document is generated and uploaded automatically, but only when that form was really
 * completed: a form nobody filled in must not appear as an agreed declaration.
 */
export async function ensureEmployeeDocuments(
  employeeId: string,
  targetFolderId?: string | null,
  uploadedBy?: string
): Promise<{ success: boolean; folderId: string | null; generatedCount: number }> {
  try {
    // 0. Check if auto-saving onboarding forms to documents is enabled in Onboarding Settings
    const { data: autoSaveSetting } = await supabase
      .from('onboarding_form_settings')
      .select('enabled')
      .eq('form_type', 'auto_save_forms_to_documents')
      .maybeSingle();

    // Default is false: unless toggled ON in Onboarding Settings, do not automatically push form PDFs to documents folder
    if (!autoSaveSetting?.enabled) {
      return { success: true, folderId: targetFolderId || null, generatedCount: 0 };
    }

    // 1. Fetch full employee record
    const { data: employee, error: empErr } = await supabase
      .from('employees')
      .select('*, organizations(id, name), branches(id, name)')
      .eq('id', employeeId)
      .maybeSingle();

    if (empErr || !employee) {
      console.error('Could not find employee for ensureEmployeeDocuments:', empErr);
      return { success: false, folderId: targetFolderId || null, generatedCount: 0 };
    }

    // 2. Resolve folder ID
    let folderId = targetFolderId;
    if (!folderId) {
      folderId = await getOrCreateEmployeeFolder(employeeId, employee, uploadedBy);
    }

    // 3. Fetch all existing documents for this employee with comprehensive deduplication
    const { data: existingDocs, error: existingError } = await supabase
      .from('documents')
      .select('id, title, file_name, file_path, folder_id')
      .eq('employee_id', employeeId);
    // Without the list every form would be filed a second time.
    if (existingError) throw existingError;

    const hasDoc = (keyword: string) => {
      const lower = keyword.toLowerCase();
      const slug = lower.replace(/\s+/g, '_');
      return (existingDocs || []).some((d: any) => {
        const titleLower = (d.title || '').toLowerCase();
        const fileLower = (d.file_name || '').toLowerCase();
        return titleLower.includes(lower) || fileLower.includes(slug);
      });
    };

    // Update folder_id for existing documents if transferred to a new folder
    if (folderId && existingDocs && existingDocs.length > 0) {
      for (const d of existingDocs) {
        if (d.folder_id !== folderId) {
          supabase
            .from('documents')
            .update({ folder_id: folderId })
            .eq('id', d.id)
            .then();
        }
      }
    }

    // 4. Fetch all 3 onboarding form responses
    const [appRes, starterRes, bankRes] = await Promise.all([
      supabase
        .from('onboarding_form_responses')
        .select('form_data')
        .eq('employee_id', employeeId)
        .eq('form_type', 'application_form')
        .maybeSingle(),
      supabase
        .from('onboarding_form_responses')
        .select('form_data')
        .eq('employee_id', employeeId)
        .eq('form_type', 'starter_checklist')
        .maybeSingle(),
      supabase
        .from('onboarding_form_responses')
        .select('form_data')
        .eq('employee_id', employeeId)
        .eq('form_type', 'bank_details')
        .maybeSingle(),
    ]);

    const orgName = employee?.organizations?.name;
    const branchName = employee?.branches?.name;

    const uploads: Array<{ title: string; doc: any; baseName: string }> = [];

    // --- APPLICATION FORM ---
    const applicationForm = appRes?.data?.form_data;
    if (!hasDoc('Application Form') && isFormComplete('application_form', applicationForm)) {
      try {
        const doc = await buildApplicationFormPdf(applicationForm as any, orgName, branchName);
        uploads.push({ title: 'Application Form', doc, baseName: 'Application_Form' });
      } catch (e) {
        console.error('Error generating Application Form PDF:', e);
      }
    }

    // --- STARTER CHECKLIST ---
    const starterForm = starterRes?.data?.form_data;
    if (!hasDoc('Starter Checklist') && isFormComplete('starter_checklist', starterForm)) {
      try {
        const doc = await buildStarterChecklistPdf(starterForm as any);
        uploads.push({ title: 'Starter Checklist', doc, baseName: 'Starter_Checklist' });
      } catch (e) {
        console.error('Error generating Starter Checklist PDF:', e);
      }
    }

    // --- BANK DETAILS ---
    const bankForm = bankRes?.data?.form_data;
    if (!hasDoc('Bank Details') && isFormComplete('bank_details', bankForm)) {
      try {
        const doc = await buildBankDetailsPdf(bankForm as any);
        uploads.push({ title: 'Bank Details', doc, baseName: 'Bank_Details' });
      } catch (e) {
        console.error('Error generating Bank Details PDF:', e);
      }
    }

    let generatedCount = 0;

    for (const u of uploads) {
      try {
        const blob: Blob = u.doc.output('blob');
        const fileName = `${u.baseName}_${employeeId}_${Date.now()}.pdf`;
        const filePath = `employees/${employeeId}/onboarding-forms/${fileName}`;

        const { error: upErr } = await supabase.storage
          .from('documents')
          .upload(filePath, blob, { contentType: 'application/pdf', upsert: true });

        if (upErr) {
          console.error(`Failed to upload ${u.title}:`, upErr);
          continue;
        }

        const { error: insErr } = await supabase.from('documents').insert({
          title: u.title,
          file_name: `${u.baseName}.pdf`,
          file_path: filePath,
          file_type: 'application/pdf',
          file_size: blob.size,
          employee_id: employeeId,
          folder_id: folderId,
          uploaded_by: uploadedBy || null,
        });

        if (!insErr) {
          generatedCount++;
        } else {
          console.error(`Failed to insert document record for ${u.title}:`, insErr);
        }
      } catch (itemErr) {
        console.error(`Error processing ${u.title}:`, itemErr);
      }
    }

    return { success: true, folderId, generatedCount };
  } catch (err) {
    console.error('ensureEmployeeDocuments error:', err);
    return { success: false, folderId: targetFolderId || null, generatedCount: 0 };
  }
}
