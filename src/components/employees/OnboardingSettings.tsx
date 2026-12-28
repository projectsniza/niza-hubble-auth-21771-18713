import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { 
  Plus, FileText, Settings, Upload, Trash2, Edit, GripVertical, 
  FileCheck, ChevronUp, ChevronDown, Eye, Layers, Loader2, Save,
  ClipboardList, Wallet, FilePen
} from 'lucide-react';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';

// Field types for form builder
const fieldTypes = [
  { value: 'text', label: 'Text Input' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'file', label: 'File Upload' },
  { value: 'textarea', label: 'Text Area' },
];

interface FormSetting {
  id: string;
  form_type: string;
  enabled: boolean;
  form_order: number;
}

interface CustomPage {
  id: string;
  name: string;
  description: string | null;
  page_order: number;
  enabled: boolean;
  fields?: PageField[];
}

interface PageField {
  id: string;
  page_id: string;
  field_label: string;
  field_type: string;
  field_options: any;
  is_required: boolean;
  field_order: number;
  placeholder: string | null;
}

interface ContractTemplate {
  id: string;
  name: string;
  contract_type: string;
  template_file_path: string | null;
  is_default: boolean;
}

interface DocumentRequirement {
  id: string;
  name: string;
  description: string | null;
  is_mandatory: boolean;
  is_locked: boolean;
  enabled: boolean;
  doc_order: number;
  requires_esignature?: boolean;
  verification_message?: string | null;
}

interface SignedDocRequirement {
  id: string;
  name: string;
  description: string | null;
  is_mandatory: boolean;
  enabled: boolean;
  doc_order: number;
}

export default function OnboardingSettings() {
  const [activeTab, setActiveTab] = useState('forms');
  const [isLoading, setIsLoading] = useState(true);
  
  // Data states
  const [formSettings, setFormSettings] = useState<FormSetting[]>([]);
  const [customPages, setCustomPages] = useState<CustomPage[]>([]);
  const [contractTemplates, setContractTemplates] = useState<ContractTemplate[]>([]);
  const [documentRequirements, setDocumentRequirements] = useState<DocumentRequirement[]>([]);
  const [signedDocRequirements, setSignedDocRequirements] = useState<SignedDocRequirement[]>([]);
  
  // Dialog states
  const [isPageDialogOpen, setIsPageDialogOpen] = useState(false);
  const [isFieldDialogOpen, setIsFieldDialogOpen] = useState(false);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isDocumentDialogOpen, setIsDocumentDialogOpen] = useState(false);
  const [isSignedDocDialogOpen, setIsSignedDocDialogOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<CustomPage | null>(null);
  const [editingField, setEditingField] = useState<PageField | null>(null);
  const [editingDocument, setEditingDocument] = useState<DocumentRequirement | null>(null);
  const [editingSignedDoc, setEditingSignedDoc] = useState<SignedDocRequirement | null>(null);
  const [selectedPageForFields, setSelectedPageForFields] = useState<CustomPage | null>(null);
  
  // Form states
  const [pageName, setPageName] = useState('');
  const [pageDescription, setPageDescription] = useState('');
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState('text');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [templateType, setTemplateType] = useState('full_time');
  const [docName, setDocName] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [docMandatory, setDocMandatory] = useState(false);
  const [docRequiresEsignature, setDocRequiresEsignature] = useState(false);
  const [docVerificationMessage, setDocVerificationMessage] = useState('');
  const [signedDocName, setSignedDocName] = useState('');
  const [signedDocDescription, setSignedDocDescription] = useState('');
  const [signedDocMandatory, setSignedDocMandatory] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ContractTemplate | null>(null);
  const [toDelete, setToDelete] = useState<{ table: string; id: string; name: string; note: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await deleteRecord(toDelete.table, toDelete.id);
      toast.success(`${toDelete.name} deleted`);
      setToDelete(null);
      fetchData();
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not delete this'));
    } finally {
      setIsDeleting(false);
    }
  };

  // Fetch all data
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch form settings
      const { data: settings, error: settingsError } = await supabase
        .from('onboarding_form_settings')
        .select('*')
        .order('form_order');
      // A failed read is not an empty list: adding the defaults now would store them twice
      if (settingsError) throw settingsError;
      
      // Create default settings if none exist
      if (!settings || settings.length === 0) {
        const defaultSettings = [
          { form_type: 'application', enabled: true, form_order: 1 },
          { form_type: 'checklist', enabled: true, form_order: 2 },
          { form_type: 'bank_details', enabled: true, form_order: 3 }
        ];
        
        for (const setting of defaultSettings) {
          await supabase.from('onboarding_form_settings').insert(setting);
        }
        
        const { data: newSettings } = await supabase
          .from('onboarding_form_settings')
          .select('*')
          .order('form_order');
        setFormSettings(newSettings || []);
      } else {
        setFormSettings(settings);
      }

      // Fetch custom pages with fields
      const { data: pages, error: pagesError } = await supabase
        .from('onboarding_custom_pages')
        .select('*')
        .order('page_order');
      
      if (pagesError) throw pagesError;
      
      // Fetch fields for each page
      const pagesWithFields = await Promise.all((pages || []).map(async (page) => {
        const { data: fields, error: fieldsError } = await supabase
          .from('onboarding_page_fields')
          .select('*')
          .eq('page_id', page.id)
          .order('field_order');
        if (fieldsError) throw fieldsError;
        return { ...page, fields: fields || [] };
      }));
      
      setCustomPages(pagesWithFields);

      // Fetch contract templates
      const { data: templates, error: templatesError } = await supabase
        .from('contract_templates')
        .select('*')
        .order('created_at');
      
      if (templatesError) throw templatesError;
      setContractTemplates(templates || []);

      // Fetch document requirements
      const { data: docs, error: docsError } = await supabase
        .from('document_requirements')
        .select('*')
        .order('doc_order');
      
      if (docsError) throw docsError;
      setDocumentRequirements(docs || []);
      // Fetch signed document requirements
      const { data: signedDocs, error: signedDocsError } = await supabase
        .from('signed_document_requirements')
        .select('*')
        .order('doc_order');
      
      if (signedDocsError) throw signedDocsError;
      setSignedDocRequirements(signedDocs || []);
    } catch (error: any) {
      toast.error('Failed to load settings: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle form setting
  const handleToggleFormSetting = async (formType: string, enabled: boolean) => {
    try {
      const existing = formSettings.find(s => s.form_type === formType && s.id);
      // Saves must be checked: a rejected save used to show "enabled" while nothing was stored.
      if (existing) {
        await updateRecord('onboarding_form_settings', existing.id, { enabled });
      } else {
        const { data: created, error } = await supabase
          .from('onboarding_form_settings')
          .insert({ form_type: formType, enabled, form_order: formSettings.length + 1 })
          .select('*')
          .single();
        if (error) throw error;
        setFormSettings([...formSettings.filter(s => s.form_type !== formType), created as any]);
      }
      if (existing) setFormSettings(formSettings.map(s => s.form_type === formType ? { ...s, enabled } : s));
      const label = formType === 'auto_save_forms_to_documents' ? 'Auto-save forms to Documents' : `${formType.replace(/_/g, ' ')} form`;
      toast.success(`${label} ${enabled ? 'enabled' : 'disabled'}`);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  // Custom Page CRUD
  const handleSavePage = async () => {
    if (!pageName.trim()) {
      toast.error('Page name is required');
      return;
    }
    
    setIsSaving(true);
    try {
      if (editingPage) {
        await updateRecord('onboarding_custom_pages', editingPage.id, { name: pageName, description: pageDescription });
        toast.success('Page updated');
      } else {
        const maxOrder = Math.max(0, ...customPages.map(p => p.page_order));
        const { error } = await supabase
          .from('onboarding_custom_pages')
          .insert({ name: pageName, description: pageDescription, page_order: maxOrder + 1 });
        
        if (error) throw error;
        toast.success('Page created');
      }
      
      setIsPageDialogOpen(false);
      setPageName('');
      setPageDescription('');
      setEditingPage(null);
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePage = async (id: string, enabled: boolean) => {
    try {
      await updateRecord('onboarding_custom_pages', id, { enabled });
      setCustomPages(pages => pages.map(p => p.id === id ? { ...p, enabled } : p));
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleMovePageUp = async (page: CustomPage, index: number) => {
    if (index === 0) return;
    const prevPage = customPages[index - 1];
    try {
      await updateRecord('onboarding_custom_pages', page.id, { page_order: prevPage.page_order });
      
      await updateRecord('onboarding_custom_pages', prevPage.id, { page_order: page.page_order });
      
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleMovePageDown = async (page: CustomPage, index: number) => {
    if (index === customPages.length - 1) return;
    const nextPage = customPages[index + 1];
    try {
      await updateRecord('onboarding_custom_pages', page.id, { page_order: nextPage.page_order });
      
      await updateRecord('onboarding_custom_pages', nextPage.id, { page_order: page.page_order });
      
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  // Field CRUD
  const handleSaveField = async () => {
    if (!fieldLabel.trim() || !selectedPageForFields) {
      toast.error('Field label is required');
      return;
    }
    
    setIsSaving(true);
    try {
      if (editingField) {
        await updateRecord('onboarding_page_fields', editingField.id, { 
            field_label: fieldLabel, 
            field_type: fieldType,
            is_required: fieldRequired,
            placeholder: fieldPlaceholder 
          });
        toast.success('Field updated');
      } else {
        const pageFields = selectedPageForFields.fields || [];
        const maxOrder = Math.max(0, ...pageFields.map(f => f.field_order));
        const { error } = await supabase
          .from('onboarding_page_fields')
          .insert({ 
            page_id: selectedPageForFields.id,
            field_label: fieldLabel, 
            field_type: fieldType,
            is_required: fieldRequired,
            placeholder: fieldPlaceholder,
            field_order: maxOrder + 1
          });
        
        if (error) throw error;
        toast.success('Field added');
      }
      
      setIsFieldDialogOpen(false);
      resetFieldForm();
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const resetFieldForm = () => {
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldPlaceholder('');
    setEditingField(null);
  };

  // Contract Template CRUD
  const handleSaveTemplate = async () => {
    if (!templateName.trim()) {
      toast.error('Template name is required');
      return;
    }
    
    setIsSaving(true);
    try {
      if (editingTemplate) {
        await updateRecord('contract_templates', editingTemplate.id, { name: templateName.trim(), contract_type: templateType });
        toast.success('Template updated');
      } else {
        const { error } = await supabase
          .from('contract_templates')
          .insert({ 
            name: templateName.trim(), 
            contract_type: templateType,
            is_default: contractTemplates.length === 0
          });
        if (error) throw error;
        toast.success('Template created');
      }
      
      setIsTemplateDialogOpen(false);
      setTemplateName('');
      setTemplateType('full_time');
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Contract template file: stored in the documents bucket and linked on the template.
  const [uploadingTemplateId, setUploadingTemplateId] = useState<string | null>(null);
  const handleUploadTemplateFile = async (template: ContractTemplate, file: File) => {
    if (file.size > 20 * 1024 * 1024) { toast.error('File is larger than 20 MB'); return; }
    setUploadingTemplateId(template.id);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `contract-templates/${template.id}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage.from('documents').upload(path, file, { upsert: false, contentType: file.type || undefined });
      if (upErr) throw upErr;
      const { data: saved, error } = await supabase
        .from('contract_templates')
        .update({ template_file_path: path })
        .eq('id', template.id)
        .select('id');
      if (error || !saved?.length) {
        await supabase.storage.from('documents').remove([path]);
        throw error || new Error('The template could not be updated');
      }
      // Remove the file this one replaces
      if (template.template_file_path) await supabase.storage.from('documents').remove([template.template_file_path]);
      setContractTemplates(prev => prev.map(t => t.id === template.id ? { ...t, template_file_path: path } : t));
      toast.success(`File ${template.template_file_path ? 'replaced' : 'uploaded'} for ${template.name}`);
    } catch (error: any) {
      toast.error(error?.message || 'Upload failed');
    } finally {
      setUploadingTemplateId(null);
    }
  };

  const handlePreviewTemplateFile = async (template: ContractTemplate) => {
    if (!template.template_file_path) return;
    // Open the tab now so the browser doesn't block it as a pop-up
    const win = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(template.template_file_path, 600);
    if (error || !data?.signedUrl) {
      win?.close();
      toast.error(error?.message || 'Could not open the file');
      return;
    }
    if (win) win.location.href = data.signedUrl; else window.location.href = data.signedUrl;
  };

  // Document Requirement CRUD
  const handleSaveDocument = async () => {
    if (!docName.trim()) {
      toast.error('Document name is required');
      return;
    }
    
    setIsSaving(true);
    try {
      if (editingDocument) {
        await updateRecord('document_requirements', editingDocument.id, { 
            name: docName, 
            description: docDescription, 
            is_mandatory: docMandatory,
            requires_esignature: docRequiresEsignature,
            verification_message: docRequiresEsignature ? docVerificationMessage : null
          });
        toast.success('Document requirement updated');
      } else {
        const maxOrder = Math.max(0, ...documentRequirements.map(d => d.doc_order));
        const { error } = await supabase
          .from('document_requirements')
          .insert({ 
            name: docName, 
            description: docDescription, 
            is_mandatory: docMandatory,
            requires_esignature: docRequiresEsignature,
            verification_message: docRequiresEsignature ? docVerificationMessage : null,
            doc_order: maxOrder + 1
          });
        
        if (error) throw error;
        toast.success('Document requirement added');
      }
      
      setIsDocumentDialogOpen(false);
      setDocName('');
      setDocDescription('');
      setDocMandatory(false);
      setDocRequiresEsignature(false);
      setDocVerificationMessage('');
      setEditingDocument(null);
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleDocument = async (id: string, enabled: boolean) => {
    try {
      await updateRecord('document_requirements', id, { enabled });
      setDocumentRequirements(docs => docs.map(d => d.id === id ? { ...d, enabled } : d));
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  // Signed Document Requirement CRUD
  const handleSaveSignedDoc = async () => {
    if (!signedDocName.trim()) {
      toast.error('Document name is required');
      return;
    }
    
    setIsSaving(true);
    try {
      if (editingSignedDoc) {
        await updateRecord('signed_document_requirements', editingSignedDoc.id, { 
            name: signedDocName, 
            description: signedDocDescription, 
            is_mandatory: signedDocMandatory
          });
        toast.success('Signed document requirement updated');
      } else {
        const maxOrder = Math.max(0, ...signedDocRequirements.map(d => d.doc_order));
        const { error } = await supabase
          .from('signed_document_requirements')
          .insert({ 
            name: signedDocName, 
            description: signedDocDescription, 
            is_mandatory: signedDocMandatory,
            doc_order: maxOrder + 1
          });
        
        if (error) throw error;
        toast.success('Signed document requirement added');
      }
      
      setIsSignedDocDialogOpen(false);
      setSignedDocName('');
      setSignedDocDescription('');
      setSignedDocMandatory(true);
      setEditingSignedDoc(null);
      fetchData();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleSignedDoc = async (id: string, enabled: boolean) => {
    try {
      await updateRecord('signed_document_requirements', id, { enabled });
      setSignedDocRequirements(docs => docs.map(d => d.id === id ? { ...d, enabled } : d));
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const getFormSettingEnabled = (formType: string) => {
    const setting = formSettings.find(s => s.form_type === formType);
    if (formType === 'auto_save_forms_to_documents') {
      return setting?.enabled ?? false;
    }
    return setting?.enabled ?? true;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <NizaLoaderInline />
      </div>
    );
  }

  // Standard Forms Tab
  const StandardFormsTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Standard Onboarding Forms</h3>
        <p className="text-sm text-muted-foreground">
          Enable or disable standard forms in the onboarding workflow
        </p>
      </div>

      <Card className="p-4 bg-blue-50 border-blue-200">
        <p className="text-sm text-blue-800">
          These forms appear between Basic Details and Contract Creation steps. 
          Disabled forms will be skipped in the onboarding workflow.
        </p>
      </Card>

      <div className="space-y-3">
        {/* Application Form */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <ClipboardList className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">Application Form</p>
                <p className="text-sm text-muted-foreground">Employee application with personal details</p>
              </div>
            </div>
            <Switch
              checked={getFormSettingEnabled('application')}
              onCheckedChange={(checked) => handleToggleFormSetting('application', checked)}
            />
          </div>
        </Card>

        {/* Starter Checklist */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">HMRC Starter Checklist</p>
                <p className="text-sm text-muted-foreground">Tax information and employee statement</p>
              </div>
            </div>
            <Switch
              checked={getFormSettingEnabled('checklist')}
              onCheckedChange={(checked) => handleToggleFormSetting('checklist', checked)}
            />
          </div>
        </Card>

        {/* Bank Details */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">Bank Account Details</p>
                <p className="text-sm text-muted-foreground">Bank information for salary payments</p>
              </div>
            </div>
            <Switch
              checked={getFormSettingEnabled('bank_details')}
              onCheckedChange={(checked) => handleToggleFormSetting('bank_details', checked)}
            />
          </div>
        </Card>

        {/* Auto-save to Document Hub Toggle */}
        <Card className="p-4 border-2 border-primary/20 bg-primary/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-foreground">Save Form PDFs to Employee Document Folder</p>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">Optional</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  When enabled, Application Form, Starter Checklist, and Bank Details will automatically save into the employee's document folder. When disabled, forms are viewable directly from onboarding and profile without cluttering document storage.
                </p>
              </div>
            </div>
            <Switch
              checked={getFormSettingEnabled('auto_save_forms_to_documents')}
              onCheckedChange={(checked) => handleToggleFormSetting('auto_save_forms_to_documents', checked)}
            />
          </div>
        </Card>
      </div>
    </div>
  );

  // Custom Pages Tab
  const CustomPagesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Custom Onboarding Pages</h3>
          <p className="text-sm text-muted-foreground">
            Create custom pages with form fields for additional data collection
          </p>
        </div>
        <Button onClick={() => { setEditingPage(null); setPageName(''); setPageDescription(''); setIsPageDialogOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Custom Page
        </Button>
      </div>

      <div className="space-y-3">
        {customPages.sort((a, b) => a.page_order - b.page_order).map((page, index) => (
          <Card key={page.id} className={`p-4 ${!page.enabled ? 'opacity-60' : ''}`}>
            <div className="flex items-center gap-4">
              <div className="cursor-grab text-muted-foreground hover:text-foreground">
                <GripVertical className="h-5 w-5" />
              </div>
              
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  <span className="font-medium">{page.name}</span>
                  <Badge variant="secondary" className="text-xs">
                    {(page.fields?.length || 0)} fields
                  </Badge>
                  {!page.enabled && (
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      Disabled
                    </Badge>
                  )}
                </div>
                {page.description && (
                  <p className="text-xs text-muted-foreground mt-1">{page.description}</p>
                )}
                
                {/* Fields list */}
                {page.fields && page.fields.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {page.fields.map(field => (
                      <div key={field.id} className="flex items-center gap-2 text-xs bg-muted/50 rounded px-2 py-1">
                        <span className="capitalize">{field.field_type}</span>
                        <span>-</span>
                        <span>{field.field_label}</span>
                        {field.is_required && <Badge variant="destructive" className="text-[10px] h-4">Required</Badge>}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 ml-auto"
                          onClick={() => {
                            setEditingField(field);
                            setFieldLabel(field.field_label);
                            setFieldType(field.field_type);
                            setFieldRequired(field.is_required);
                            setFieldPlaceholder(field.placeholder || '');
                            setSelectedPageForFields(page);
                            setIsFieldDialogOpen(true);
                          }}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 text-destructive"
                          onClick={() => setToDelete({ table: 'onboarding_page_fields', id: field.id, name: field.field_label, note: 'The field is removed from its page.' })}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-1 text-xs"
                  onClick={() => {
                    setSelectedPageForFields(page);
                    resetFieldForm();
                    setIsFieldDialogOpen(true);
                  }}
                >
                  <Plus className="h-3 w-3" />
                  Add Field
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => handleMovePageUp(page, index)}
                >
                  <ChevronUp className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === customPages.length - 1}
                  onClick={() => handleMovePageDown(page, index)}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
                
                <Switch
                  checked={page.enabled}
                  onCheckedChange={(checked) => handleTogglePage(page.id, checked)}
                />
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { 
                    setEditingPage(page); 
                    setPageName(page.name);
                    setPageDescription(page.description || '');
                    setIsPageDialogOpen(true); 
                  }}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setToDelete({ table: 'onboarding_custom_pages', id: page.id, name: page.name, note: 'The page and all its fields are deleted for good.' })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {customPages.length === 0 && (
          <Card className="p-8 text-center">
            <Layers className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No custom pages created yet</p>
            <Button 
              variant="outline" 
              className="mt-4"
              onClick={() => { setEditingPage(null); setPageName(''); setPageDescription(''); setIsPageDialogOpen(true); }}
            >
              Create your first page
            </Button>
          </Card>
        )}
      </div>
    </div>
  );

  // Contract Settings Tab
  const ContractSettingsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Contract Templates</h3>
          <p className="text-sm text-muted-foreground">
            Manage contract templates with merge fields for auto-population
          </p>
        </div>
        <Button onClick={() => { setEditingTemplate(null); setTemplateName(''); setTemplateType('full_time'); setIsTemplateDialogOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Template
        </Button>
      </div>

      <Card className="p-4 bg-amber-50 border-amber-200">
        <p className="text-sm text-amber-800">
          <strong>Merge Fields:</strong> Use placeholders like {'{{employee_name}}'}, {'{{job_title}}'}, {'{{branch}}'}, {'{{salary}}'}, {'{{start_date}}'} in your templates. 
          These will be automatically replaced with employee data.
        </p>
      </Card>

      <div className="space-y-3">
        {contractTemplates.map((template) => (
          <Card key={template.id} className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{template.name}</span>
                  {template.is_default && (
                    <Badge className="text-xs">Default</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground capitalize">{template.contract_type.replace('_', ' ')}</p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id={`contract-template-file-${template.id}`}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) handleUploadTemplateFile(template, file);
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={uploadingTemplateId === template.id}
                  onClick={() => document.getElementById(`contract-template-file-${template.id}`)?.click()}
                >
                  {uploadingTemplateId === template.id
                    ? <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    : <Upload className="h-4 w-4 mr-1" />}
                  {template.template_file_path ? 'Replace' : 'Upload'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!template.template_file_path}
                  title={template.template_file_path ? 'Open the uploaded file' : 'Upload a file first'}
                  onClick={() => handlePreviewTemplateFile(template)}
                >
                  <Eye className="h-4 w-4 mr-1" />
                  Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingTemplate(template);
                    setTemplateName(template.name);
                    setTemplateType(template.contract_type);
                    setIsTemplateDialogOpen(true);
                  }}
                >
                  <Edit className="h-4 w-4 mr-1" />
                  Edit
                </Button>
                {!template.is_default && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setToDelete({ table: 'contract_templates', id: template.id, name: template.name, note: 'The template is deleted for good.' })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}

        {contractTemplates.length === 0 && (
          <Card className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No contract templates yet</p>
            <Button 
              variant="outline" 
              className="mt-4"
              onClick={() => { setEditingTemplate(null); setTemplateName(''); setTemplateType('full_time'); setIsTemplateDialogOpen(true); }}
            >
              Add your first template
            </Button>
          </Card>
        )}
      </div>
    </div>
  );

  // Document Requirements Tab
  const DocumentRequirementsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Document Requirements</h3>
          <p className="text-sm text-muted-foreground">
            Configure required documents for employee onboarding
          </p>
        </div>
        <Button onClick={() => { setDocName(''); setDocDescription(''); setDocMandatory(false); setDocRequiresEsignature(false); setDocVerificationMessage(''); setEditingDocument(null); setIsDocumentDialogOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Document
        </Button>
      </div>

      <div className="space-y-3">
        {documentRequirements.sort((a, b) => a.doc_order - b.doc_order).map((doc) => (
          <Card key={doc.id} className={`p-4 ${!doc.enabled ? 'opacity-60' : ''}`}>
            <div className="flex items-center gap-4">
              <div className="cursor-grab text-muted-foreground hover:text-foreground">
                <GripVertical className="h-5 w-5" />
              </div>
              
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <FileCheck className="h-4 w-4 text-primary" />
                  <span className="font-medium">{doc.name}</span>
                  {doc.is_mandatory && (
                    <Badge variant="destructive" className="text-xs">Required</Badge>
                  )}
                  {doc.requires_esignature && (
                    <Badge variant="default" className="text-xs bg-blue-500">E-Sign</Badge>
                  )}
                  {doc.is_locked && (
                    <Badge variant="secondary" className="text-xs">Locked</Badge>
                  )}
                  {!doc.enabled && (
                    <Badge variant="outline" className="text-xs">Disabled</Badge>
                  )}
                </div>
                {doc.description && (
                  <p className="text-xs text-muted-foreground mt-1">{doc.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={doc.enabled}
                  onCheckedChange={(checked) => handleToggleDocument(doc.id, checked)}
                  disabled={doc.is_locked}
                />
                
                {!doc.is_locked && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { 
                        setEditingDocument(doc);
                        setDocName(doc.name);
                        setDocDescription(doc.description || '');
                        setDocMandatory(doc.is_mandatory);
                        setDocRequiresEsignature(doc.requires_esignature || false);
                        setDocVerificationMessage(doc.verification_message || '');
                        setIsDocumentDialogOpen(true);
                      }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setToDelete({ table: 'document_requirements', id: doc.id, name: doc.name, note: 'It will no longer be asked for. Files already uploaded are kept.' })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        ))}

        {documentRequirements.length === 0 && (
          <Card className="p-8 text-center">
            <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No document requirements configured</p>
            <Button 
              variant="outline" 
              className="mt-4"
              onClick={() => { setDocName(''); setDocDescription(''); setDocMandatory(false); setDocRequiresEsignature(false); setDocVerificationMessage(''); setEditingDocument(null); setIsDocumentDialogOpen(true); }}
            >
              Add your first document requirement
            </Button>
          </Card>
        )}
      </div>
    </div>
  );

  // Signed Documents Tab
  const SignedDocumentsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Signed Document Requirements</h3>
          <p className="text-sm text-muted-foreground">
            Configure documents employees must upload after signing their contract, before onboarding is completed
          </p>
        </div>
        <Button onClick={() => { setSignedDocName(''); setSignedDocDescription(''); setSignedDocMandatory(true); setEditingSignedDoc(null); setIsSignedDocDialogOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Signed Document
        </Button>
      </div>

      <Card className="p-4 bg-blue-50 border-blue-200">
        <p className="text-sm text-blue-800">
          These documents will be requested from the employee <strong>after</strong> the signed contract is uploaded, 
          before the onboarding process is marked complete. Examples: ID Card Copy, DBS Certificate, Health Declaration Form.
        </p>
      </Card>

      <div className="space-y-3">
        {signedDocRequirements.sort((a, b) => a.doc_order - b.doc_order).map((doc) => (
          <Card key={doc.id} className={`p-4 ${!doc.enabled ? 'opacity-60' : ''}`}>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FilePen className="h-5 w-5 text-primary" />
              </div>
              
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{doc.name}</span>
                  {doc.is_mandatory && (
                    <Badge variant="destructive" className="text-xs">Required</Badge>
                  )}
                  {!doc.enabled && (
                    <Badge variant="outline" className="text-xs">Disabled</Badge>
                  )}
                </div>
                {doc.description && (
                  <p className="text-xs text-muted-foreground mt-1">{doc.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={doc.enabled}
                  onCheckedChange={(checked) => handleToggleSignedDoc(doc.id, checked)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { 
                    setEditingSignedDoc(doc);
                    setSignedDocName(doc.name);
                    setSignedDocDescription(doc.description || '');
                    setSignedDocMandatory(doc.is_mandatory);
                    setIsSignedDocDialogOpen(true);
                  }}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setToDelete({ table: 'signed_document_requirements', id: doc.id, name: doc.name, note: 'It will no longer be asked for, and the record of who uploaded it is deleted. The files stay in Documents. To only stop asking for it, switch it off instead.' })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {signedDocRequirements.length === 0 && (
          <Card className="p-8 text-center">
            <FilePen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No signed document requirements configured</p>
            <p className="text-xs text-muted-foreground mt-1">Add documents that employees must upload after signing their contract</p>
            <Button 
              variant="outline" 
              className="mt-4"
              onClick={() => { setSignedDocName(''); setSignedDocDescription(''); setSignedDocMandatory(true); setEditingSignedDoc(null); setIsSignedDocDialogOpen(true); }}
            >
              Add your first signed document
            </Button>
          </Card>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Onboarding Settings</h2>
        <p className="text-muted-foreground">Configure the employee onboarding workflow</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="forms" className="gap-2">
            <Settings className="h-4 w-4" />
            Standard Forms
          </TabsTrigger>
          <TabsTrigger value="custom-pages" className="gap-2">
            <Layers className="h-4 w-4" />
            Custom Pages
          </TabsTrigger>
          <TabsTrigger value="contracts" className="gap-2">
            <FileText className="h-4 w-4" />
            Contracts
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-2">
            <FileCheck className="h-4 w-4" />
            Documents
          </TabsTrigger>
          <TabsTrigger value="signed-documents" className="gap-2">
            <FilePen className="h-4 w-4" />
            Signed Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="forms" className="mt-6">
          <StandardFormsTab />
        </TabsContent>

        <TabsContent value="custom-pages" className="mt-6">
          <CustomPagesTab />
        </TabsContent>

        <TabsContent value="contracts" className="mt-6">
          <ContractSettingsTab />
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <DocumentRequirementsTab />
        </TabsContent>

        <TabsContent value="signed-documents" className="mt-6">
          <SignedDocumentsTab />
        </TabsContent>
      </Tabs>

      {/* Page Dialog */}
      <Dialog open={isPageDialogOpen} onOpenChange={setIsPageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPage ? 'Edit' : 'Add'} Custom Page</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Page Name</Label>
              <Input
                placeholder="e.g., Emergency Contact"
                value={pageName}
                onChange={(e) => setPageName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                placeholder="Describe what this page collects..."
                value={pageDescription}
                onChange={(e) => setPageDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPageDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSavePage} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingPage ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Field Dialog */}
      <Dialog open={isFieldDialogOpen} onOpenChange={setIsFieldDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingField ? 'Edit' : 'Add'} Field</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Field Label</Label>
              <Input
                placeholder="e.g., Phone Number"
                value={fieldLabel}
                onChange={(e) => setFieldLabel(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Field Type</Label>
              <Select value={fieldType} onValueChange={setFieldType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fieldTypes.map(type => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Placeholder (optional)</Label>
              <Input
                placeholder="e.g., Enter phone number..."
                value={fieldPlaceholder}
                onChange={(e) => setFieldPlaceholder(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="field-required"
                checked={fieldRequired}
                onCheckedChange={(checked) => setFieldRequired(checked as boolean)}
              />
              <Label htmlFor="field-required">Required field</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsFieldDialogOpen(false); resetFieldForm(); }}>Cancel</Button>
            <Button onClick={handleSaveField} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingField ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template Dialog */}
      <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Contract Template' : 'Add Contract Template'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Template Name</Label>
              <Input
                placeholder="e.g., Full Time Contract"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Contract Type</Label>
              <Select value={templateType} onValueChange={setTemplateType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="temporary">Temporary</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTemplateDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveTemplate} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingTemplate ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document Dialog */}
      <Dialog open={isDocumentDialogOpen} onOpenChange={setIsDocumentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingDocument ? 'Edit' : 'Add'} Document Requirement</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Document Name</Label>
              <Input
                placeholder="e.g., Passport Copy"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
              />
              {editingDocument && docName.trim() !== editingDocument.name && (
                <p className="text-xs text-amber-600">People still in onboarding who uploaded this under the old name will be asked for it again.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                placeholder="Describe the document..."
                value={docDescription}
                onChange={(e) => setDocDescription(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="doc-mandatory"
                checked={docMandatory}
                onCheckedChange={(checked) => setDocMandatory(checked as boolean)}
              />
              <Label htmlFor="doc-mandatory">Mandatory document</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="doc-esignature"
                checked={docRequiresEsignature}
                onCheckedChange={(checked) => setDocRequiresEsignature(checked as boolean)}
              />
              <Label htmlFor="doc-esignature">Requires e-signature verification</Label>
            </div>
            {docRequiresEsignature && (
              <div className="space-y-2 pl-6 border-l-2 border-primary/20">
                <Label>Verification Message</Label>
                <Textarea
                  placeholder="e.g., I confirm that this document is authentic and the information provided is accurate."
                  value={docVerificationMessage}
                  onChange={(e) => setDocVerificationMessage(e.target.value)}
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  The uploader will need to enter their name, role, and sign below this message.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDocumentDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveDocument} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingDocument ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Signed Document Dialog */}
      <Dialog open={isSignedDocDialogOpen} onOpenChange={setIsSignedDocDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSignedDoc ? 'Edit' : 'Add'} Signed Document Requirement</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Document Name *</Label>
              <Input
                placeholder="e.g., ID Card Copy, DBS Certificate"
                value={signedDocName}
                onChange={(e) => setSignedDocName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                placeholder="Describe the document..."
                value={signedDocDescription}
                onChange={(e) => setSignedDocDescription(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="signed-doc-mandatory"
                checked={signedDocMandatory}
                onCheckedChange={(checked) => setSignedDocMandatory(checked as boolean)}
              />
              <Label htmlFor="signed-doc-mandatory">Mandatory document</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSignedDocDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveSignedDoc} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingSignedDoc ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && !isDeleting && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>{toDelete?.note}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={isDeleting} onClick={(e) => { e.preventDefault(); handleDelete(); }} className="bg-destructive text-destructive-foreground">
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
