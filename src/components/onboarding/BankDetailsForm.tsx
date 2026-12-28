import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Download, Save, ArrowLeft, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import FormLoadNotice from '@/components/onboarding/FormLoadNotice';
import { toast } from 'sonner';
import { jsPDF } from 'jspdf';
import nizaLogo from '@/assets/niza-group-logo.png';

interface BankDetailsFormProps {
  employeeId: string;
  employeeData: {
    first_name: string;
    last_name: string;
    phone?: string;
    address?: string;
  };
  onSave: () => void;
  onNext: () => void;
  onBack?: () => void;
  readOnly?: boolean;
}

interface FormData {
  your_name: string;
  telephone_number: string;
  bank_name: string;
  bank_address: string;
  bank_telephone: string;
  sort_code: string;
  account_number: string;
  building_society_roll: string;
  account_holder_name: string;
  declaration_agreed: boolean;
  signature: string;
  signature_date: string;
}

interface ValidationErrors {
  [key: string]: string;
}

export default function BankDetailsForm({
  employeeId,
  employeeData,
  onSave,
  onNext,
  onBack,
  readOnly = false
}: BankDetailsFormProps) {
  const [loading, setLoading] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // Saving is only allowed once the saved answers were read: otherwise a blank form would replace them.
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [formData, setFormData] = useState<FormData>({
    your_name: `${employeeData.first_name} ${employeeData.last_name}`,
    telephone_number: employeeData.phone || '',
    bank_name: '',
    bank_address: '',
    bank_telephone: '',
    sort_code: '',
    account_number: '',
    building_society_roll: '',
    account_holder_name: `${employeeData.first_name} ${employeeData.last_name}`,
    declaration_agreed: false,
    signature: '',
    signature_date: ''
  });

  useEffect(() => {
    loadSavedData();
  }, [employeeId]);

  const loadSavedData = async () => {
    setLoadState('loading');
    const { data: bankData, error: loadError } = await supabase
      .from('onboarding_form_responses')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('form_type', 'bank_details')
      .maybeSingle();
    if (loadError) {
      console.error('Could not load the saved bank details:', loadError);
      setLoadState('failed');
      return;
    }
    setLoadState('ready');

    if (bankData?.form_data) {
      setFormData(prev => ({ ...prev, ...(bankData.form_data as unknown as FormData) }));
      setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return;
    }

    const { data: applicationData } = await supabase
      .from('onboarding_form_responses')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('form_type', 'application_form')
      .maybeSingle();

    if (applicationData?.form_data) {
      const appForm = applicationData.form_data as any;
      setFormData(prev => ({
        ...prev,
        telephone_number: prev.telephone_number || appForm.phone || '',
      }));
    }
  };

  const updateField = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: ValidationErrors = {};

    // Mandatory fields
    if (!formData.your_name.trim()) {
      newErrors.your_name = 'Your name is required';
    }
    if (!formData.telephone_number.trim()) {
      newErrors.telephone_number = 'Telephone number is required';
    } else if (!/^[\d\s\-+()]+$/.test(formData.telephone_number)) {
      newErrors.telephone_number = 'Invalid phone number format';
    }
    if (!formData.bank_name.trim()) {
      newErrors.bank_name = 'Bank name is required';
    }
    if (!formData.bank_address.trim()) {
      newErrors.bank_address = 'Bank address is required';
    }
    if (!formData.sort_code.trim()) {
      newErrors.sort_code = 'Sort code is required';
    } else if (!/^\d{2}-\d{2}-\d{2}$/.test(formData.sort_code)) {
      newErrors.sort_code = 'Sort code must be in format XX-XX-XX';
    }
    if (!formData.account_number.trim()) {
      newErrors.account_number = 'Account number is required';
    } else if (!/^\d{8}$/.test(formData.account_number)) {
      newErrors.account_number = 'Account number must be 8 digits';
    }
    if (!formData.account_holder_name.trim()) {
      newErrors.account_holder_name = 'Account holder name is required';
    }
    // Declaration is mandatory
    if (!formData.declaration_agreed) {
      newErrors.declaration_agreed = 'You must agree to the declaration';
    }
    // Signature fields are optional - to be signed by employee while uploading

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (): Promise<boolean> => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('onboarding_form_responses')
        .upsert({
          employee_id: employeeId,
          form_type: 'bank_details',
          form_data: formData as any,
          signature: formData.signature,
          signed_at: formData.signature ? new Date().toISOString() : null
        }, { onConflict: 'employee_id,form_type' });

      if (error) throw error;
      setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      toast.success('Bank details saved successfully');
      onSave();
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to save bank details';
      toast.error(message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndContinue = async () => {
    if (!validateForm()) {
      toast.error('Please fill in all required fields correctly');
      return;
    }
    
    const saved = await handleSave();
    if (saved) {
      onNext();
    }
  };

  if (loadState !== 'ready') {
    return <FormLoadNotice name="bank details" failed={loadState === 'failed'} onRetry={loadSavedData} onBack={onBack} />;
  }

  const handleDownloadPDF = async () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;
    const labelX = margin;
    const valueX = margin + 75; // consistent value column
    const lineHeight = 7;
    let y = 20;
    
    const loadLogoImage = (): Promise<string> => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => resolve('');
        img.src = nizaLogo;
      });
    };

    const logoDataUrl = await loadLogoImage();

    // Header - Logo centered
    if (logoDataUrl) {
      doc.addImage(logoDataUrl, 'PNG', pageWidth / 2 - 20, y - 10, 40, 12);
      y += 12;
    }

    // Title
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('EMPLOYEE BANK DETAILS FORM', pageWidth / 2, y, { align: 'center' });
    y += 8;

    // Subtitle
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Please complete the following information carefully.', pageWidth / 2, y, { align: 'center' });
    y += 5;
    doc.setTextColor(200, 100, 0);
    doc.text('Incorrect information will result in a delay in payment.', pageWidth / 2, y, { align: 'center' });
    doc.setTextColor(0, 0, 0);
    y += 10;

    // Separator line
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Helper to draw a label-value row
    const addRow = (label: string, value: string, bold = true) => {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(label, labelX, y);
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFont('helvetica', 'normal');
      doc.text(value || '____________________', valueX, y);
      y += lineHeight;
    };

    // Form fields - aligned consistently
    addRow('YOUR NAME:', formData.your_name);
    addRow('YOUR TELEPHONE NUMBER:', formData.telephone_number);
    y += 4;

    // Bank name - full width
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('NAME OF BANK OR BUILDING SOCIETY:', labelX, y);
    y += lineHeight;
    doc.setFont('helvetica', 'normal');
    doc.text(formData.bank_name || '____________________', labelX, y);
    y += lineHeight + 4;

    // Bank address - multi-line
    doc.setFont('helvetica', 'bold');
    doc.text('BANK OR BUILDING SOCIETY ADDRESS:', labelX, y);
    y += lineHeight;
    doc.setFont('helvetica', 'normal');
    const addressLines = doc.splitTextToSize(formData.bank_address || '____________________', contentWidth);
    doc.text(addressLines, labelX, y);
    y += addressLines.length * 5 + 4;

    // Bank telephone
    addRow('TELEPHONE NUMBER OF BRANCH:', formData.bank_telephone);
    y += 4;

    // Sort code and Account number side by side
    doc.setFont('helvetica', 'bold');
    doc.text('BANK SORT CODE:', labelX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(formData.sort_code || '__ - __ - __', labelX + 45, y);
    doc.setFont('helvetica', 'bold');
    doc.text('ACCOUNT NUMBER:', labelX + 95, y);
    doc.setFont('helvetica', 'normal');
    doc.text(formData.account_number || '________', labelX + 140, y);
    y += lineHeight + 2;

    // Building society roll
    addRow('BUILDING SOCIETY ROLL NO:', formData.building_society_roll);
    y += 4;

    // Account holder name
    doc.setFont('helvetica', 'bold');
    doc.text('NAME OF ACCOUNT HOLDER:', labelX, y);
    y += lineHeight;
    doc.setFont('helvetica', 'normal');
    doc.text(formData.account_holder_name || '____________________', labelX, y);
    y += lineHeight + 8;

    // Separator
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Declaration
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Declaration', labelX, y);
    y += lineHeight;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const declText = 'I confirm that the bank details provided above are correct and that payments should be made to this account.';
    const declLines = doc.splitTextToSize(declText, contentWidth);
    doc.text(declLines, labelX, y);
    y += declLines.length * 4 + 4;

    // Declaration checkbox in PDF
    const drawCheckbox = (x: number, yPos: number, checked: boolean) => {
      const size = 3;
      doc.setDrawColor(0);
      doc.setLineWidth(0.3);
      doc.rect(x, yPos - size, size, size);
      if (checked) {
        doc.line(x + 0.5, yPos - size / 2, x + size / 2, yPos - 0.5);
        doc.line(x + size / 2, yPos - 0.5, x + size - 0.5, yPos - size + 0.5);
      }
    };
    drawCheckbox(labelX, y, formData.declaration_agreed === true);
    doc.text('  I agree to the above declaration', labelX + 5, y);
    y += lineHeight + 4;

    // Format date as DD/MM/YYYY
    const formatDateDisplay = (dateStr: string) => {
      if (!dateStr) return '____________________';
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    };

    // Signature and Date on same line
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Signature:', labelX, y);
    doc.setFont('helvetica', 'italic');
    doc.text(formData.signature || '____________________', labelX + 25, y);
    doc.setFont('helvetica', 'bold');
    doc.text('Date:', labelX + 105, y);
    doc.setFont('helvetica', 'normal');
    doc.text(formatDateDisplay(formData.signature_date), labelX + 118, y);
    
    doc.save(`Bank_Details_${formData.your_name.replace(/\s/g, '_')}.pdf`);
    toast.success('PDF downloaded successfully');
  };

  const formatSortCode = (value: string) => {
    const numbers = value.replace(/\D/g, '').slice(0, 6);
    if (numbers.length >= 4) {
      return `${numbers.slice(0, 2)}-${numbers.slice(2, 4)}-${numbers.slice(4)}`;
    } else if (numbers.length >= 2) {
      return `${numbers.slice(0, 2)}-${numbers.slice(2)}`;
    }
    return numbers;
  };

  const RequiredLabel = ({ children, error }: { children: React.ReactNode; error?: string }) => (
    <Label className={`text-base font-medium ${error ? 'text-destructive' : ''}`}>
      {children} <span className="text-destructive">*</span>
    </Label>
  );

  const ErrorMessage = ({ error }: { error?: string }) => {
    if (!error) return null;
    return (
      <p className="text-sm text-destructive flex items-center gap-1 mt-1">
        <AlertCircle className="h-3 w-3" />
        {error}
      </p>
    );
  };

  return (
    <div className="space-y-6">
      {/* Guidance Banner */}
      <div className="bg-slate-50 dark:bg-slate-900/50 border rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground tracking-tight">Stage 4: Bank & Payroll Account Details</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Provide UK bank details for monthly wage disbursements. Details are securely encrypted in compliance with financial data standards.
            </p>
          </div>
          {savedAt ? (
            <Badge className="bg-emerald-600 text-white text-xs py-1 px-3 flex-shrink-0 font-normal">
              Bank Details Saved ({savedAt})
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs bg-background py-1 px-3 flex-shrink-0 font-normal">
              Draft Pending Save
            </Badge>
          )}
        </div>
      </div>

      <Card className="p-8 print:shadow-none bg-card shadow-sm border">
        {/* Header */}
        <div className="text-center mb-8 border-b pb-6">
          <img src={nizaLogo} alt="Niza Group" className="h-14 mx-auto mb-3" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Employee Bank Details</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Ensure sort code (XX-XX-XX) and 8-digit account number are accurate to prevent payment delays.
          </p>
        </div>

        {/* Form Fields */}
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2" data-field="your_name">
              <RequiredLabel error={errors.your_name}>YOUR NAME:</RequiredLabel>
              <Input
                value={formData.your_name}
                onChange={(e) => updateField('your_name', e.target.value)}
                className={`text-lg ${errors.your_name ? 'border-destructive' : ''}`}
                disabled={readOnly}
              />
              <ErrorMessage error={errors.your_name} />
            </div>
            <div className="space-y-2" data-field="telephone_number">
              <RequiredLabel error={errors.telephone_number}>YOUR TELEPHONE NUMBER:</RequiredLabel>
              <Input
                value={formData.telephone_number}
                onChange={(e) => updateField('telephone_number', e.target.value)}
                className={`text-lg ${errors.telephone_number ? 'border-destructive' : ''}`}
                disabled={readOnly}
                placeholder="e.g., 07123 456789"
              />
              <ErrorMessage error={errors.telephone_number} />
            </div>
          </div>

          <div className="space-y-2" data-field="bank_name">
            <RequiredLabel error={errors.bank_name}>NAME OF BANK OR BUILDING SOCIETY:</RequiredLabel>
            <Input
              value={formData.bank_name}
              onChange={(e) => updateField('bank_name', e.target.value)}
              placeholder="e.g., Barclays, HSBC, Nationwide"
              className={`text-lg ${errors.bank_name ? 'border-destructive' : ''}`}
              disabled={readOnly}
            />
            <ErrorMessage error={errors.bank_name} />
          </div>

          <div className="space-y-2" data-field="bank_address">
            <RequiredLabel error={errors.bank_address}>BANK OR BUILDING SOCIETY ADDRESS:</RequiredLabel>
            <Textarea
              value={formData.bank_address}
              onChange={(e) => updateField('bank_address', e.target.value)}
              placeholder="Full branch address"
              rows={3}
              disabled={readOnly}
              className={errors.bank_address ? 'border-destructive' : ''}
            />
            <ErrorMessage error={errors.bank_address} />
          </div>

          <div className="space-y-2">
            <Label className="text-base font-medium">TELEPHONE NUMBER OF YOUR BRANCH:</Label>
            <Input
              value={formData.bank_telephone}
              onChange={(e) => updateField('bank_telephone', e.target.value)}
              disabled={readOnly}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2" data-field="sort_code">
              <RequiredLabel error={errors.sort_code}>BANK SORT CODE:</RequiredLabel>
              <Input
                value={formData.sort_code}
                onChange={(e) => updateField('sort_code', formatSortCode(e.target.value))}
                placeholder="00-00-00"
                className={`text-lg font-mono tracking-wider ${errors.sort_code ? 'border-destructive' : ''}`}
                disabled={readOnly}
              />
              <ErrorMessage error={errors.sort_code} />
            </div>
            <div className="space-y-2" data-field="account_number">
              <RequiredLabel error={errors.account_number}>BANK ACCOUNT NUMBER:</RequiredLabel>
              <Input
                value={formData.account_number}
                onChange={(e) => updateField('account_number', e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="12345678"
                className={`text-lg font-mono tracking-wider ${errors.account_number ? 'border-destructive' : ''}`}
                maxLength={8}
                disabled={readOnly}
              />
              <ErrorMessage error={errors.account_number} />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-base font-medium">BUILDING SOCIETY ROLL NUMBER (if applicable):</Label>
            <Input
              value={formData.building_society_roll}
              onChange={(e) => updateField('building_society_roll', e.target.value)}
              disabled={readOnly}
            />
          </div>

          <div className="space-y-2" data-field="account_holder_name">
            <RequiredLabel error={errors.account_holder_name}>NAME OF ACCOUNT HOLDER:</RequiredLabel>
            <Input
              value={formData.account_holder_name}
              onChange={(e) => updateField('account_holder_name', e.target.value)}
              placeholder="As it appears on your bank account"
              className={`text-lg ${errors.account_holder_name ? 'border-destructive' : ''}`}
              disabled={readOnly}
            />
            <ErrorMessage error={errors.account_holder_name} />
          </div>

          {/* Declaration & Signature */}
          <div className="border-t pt-6 mt-6">
            <h3 className="font-semibold text-lg mb-4">Declaration</h3>
            <p className="text-sm text-muted-foreground mb-4">
              I confirm that the bank details provided above are correct and that payments should be made to this account.
            </p>
            <div className="flex items-center gap-2 mb-4" data-field="declaration_agreed">
              <Checkbox
                checked={formData.declaration_agreed}
                onCheckedChange={(checked) => updateField('declaration_agreed', !!checked)}
                disabled={readOnly}
              />
              <RequiredLabel error={errors.declaration_agreed}>I agree to the above declaration</RequiredLabel>
              <ErrorMessage error={errors.declaration_agreed} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2" data-field="signature">
              <Label>Signature (To be signed by employee while uploading)</Label>
                <Input
                  value="To be signed by employee while uploading"
                  readOnly
                  disabled
                  className="italic bg-muted/50 cursor-not-allowed"
                />
              </div>
              <div className="space-y-2" data-field="signature_date">
                <Label>Date</Label>
                <Input
                  type="date"
                  value=""
                  readOnly
                  disabled
                  className="bg-muted/50 cursor-not-allowed"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        {!readOnly && (
          <div className="flex flex-wrap justify-between items-center gap-4 mt-8 pt-6 border-t print:hidden">
            <div className="flex items-center gap-2">
              {onBack && (
                <Button variant="outline" size="sm" onClick={onBack} className="gap-2 text-xs h-9">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous Stage
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handleDownloadPDF} className="gap-2 text-xs h-9">
                <Download className="h-3.5 w-3.5" />
                Download PDF Copy
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleSave} disabled={loading} className="gap-2 text-xs h-9">
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </Button>
              <Button size="sm" onClick={handleSaveAndContinue} disabled={loading} className="gap-2 text-xs h-9 px-5">
                {loading ? 'Saving Data...' : 'Save & Continue'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
