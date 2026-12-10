import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import nizaLogo from '@/assets/niza-group-logo.png';

/** Payslip PDF used by Payroll and by an employee's My Profile (moved here unchanged from Payroll.tsx). */
export interface PayrollCategory {
  id: string;
  name: string;
  category_type: string;
  description: string | null;
  is_default: boolean;
}

const loadLogoAsBase64 = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } else {
        reject(new Error('Failed to get canvas context'));
      }
    };
    img.onerror = reject;
    img.src = nizaLogo;
  });
};

export const generatePayslipPDF = async (
  record: any, 
  employee: any, 
  salary: any,
  categories: PayrollCategory[],
  items: any[]
) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  const primaryColor: [number, number, number] = [0, 87, 217];
  const darkColor: [number, number, number] = [30, 41, 59];
  const grayColor: [number, number, number] = [100, 116, 139];
  const lightGray: [number, number, number] = [241, 245, 249];
  
  try {
    const logoBase64 = await loadLogoAsBase64();
    doc.addImage(logoBase64, 'PNG', 15, 10, 45, 15);
  } catch (error) {
    console.error('Failed to load logo:', error);
  }
  
  doc.setFontSize(10);
  doc.setTextColor(...grayColor);
  doc.text('Niza Group', pageWidth - 15, 15, { align: 'right' });
  doc.text('United Kingdom', pageWidth - 15, 21, { align: 'right' });
  
  doc.setFontSize(22);
  doc.setTextColor(...darkColor);
  doc.setFont('helvetica', 'bold');
  doc.text('PAYSLIP', pageWidth / 2, 45, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'normal');
  const monthYear = format(new Date(record.month), 'MMMM yyyy');
  doc.text(`Pay Period: ${monthYear}`, pageWidth / 2, 53, { align: 'center' });
  
  doc.setDrawColor(...primaryColor);
  doc.setLineWidth(0.5);
  doc.line(15, 60, pageWidth - 15, 60);
  
  let y = 70;
  
  doc.setFillColor(...lightGray);
  doc.roundedRect(15, y, pageWidth - 30, 35, 3, 3, 'F');
  
  doc.setFontSize(11);
  doc.setTextColor(...darkColor);
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Details', 20, y + 10);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...grayColor);
  
  doc.text('Name:', 20, y + 20);
  doc.text('Job Title:', 20, y + 28);
  
  doc.setTextColor(...darkColor);
  doc.text(`${employee?.first_name || ''} ${employee?.last_name || ''}`, 55, y + 20);
  doc.text(employee?.job_title || 'N/A', 55, y + 28);
  
  doc.setTextColor(...grayColor);
  doc.text('Employee ID:', pageWidth / 2 + 10, y + 20);
  doc.text('Department:', pageWidth / 2 + 10, y + 28);
  
  doc.setTextColor(...darkColor);
  doc.text(employee?.id?.slice(0, 8) || 'N/A', pageWidth / 2 + 50, y + 20);
  doc.text(employee?.department || 'N/A', pageWidth / 2 + 50, y + 28);
  
  y += 45;
  
  // Earnings & Deductions from items
  const additionItems = items.filter(i => {
    const cat = categories.find(c => c.id === i.category_id);
    return cat?.category_type === 'addition';
  });
  const deductionItems = items.filter(i => {
    const cat = categories.find(c => c.id === i.category_id);
    return cat?.category_type === 'deduction';
  });
  
  doc.setFillColor(...primaryColor);
  doc.roundedRect(15, y, (pageWidth - 35) / 2, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EARNINGS', 20, y + 5.5);
  
  doc.setFillColor(220, 38, 38);
  doc.roundedRect(pageWidth / 2 + 2.5, y, (pageWidth - 35) / 2, 8, 2, 2, 'F');
  doc.text('DEDUCTIONS', pageWidth / 2 + 7.5, y + 5.5);
  
  y += 15;
  
  const basicSalary = record.basic_salary || 0;
  let totalEarnings = basicSalary;
  
  const earningsLeft = 20;
  const earningsValueLeft = 75;
  
  doc.setTextColor(...grayColor);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Basic Salary', earningsLeft, y);
  doc.setTextColor(...darkColor);
  doc.text(`£${basicSalary.toFixed(2)}`, earningsValueLeft, y, { align: 'right' });
  y += 7;
  
  additionItems.forEach(item => {
    const cat = categories.find(c => c.id === item.category_id);
    doc.setTextColor(...grayColor);
    doc.text(cat?.name || 'Allowance', earningsLeft, y);
    doc.setTextColor(...darkColor);
    doc.text(`£${(item.amount || 0).toFixed(2)}`, earningsValueLeft, y, { align: 'right' });
    totalEarnings += (item.amount || 0);
    y += 7;
  });
  
  let yDed = y - 7 - (additionItems.length * 7);
  const dedLeft = pageWidth / 2 + 7.5;
  const dedValueRight = pageWidth - 25;
  let totalDeductions = 0;
  
  deductionItems.forEach(item => {
    const cat = categories.find(c => c.id === item.category_id);
    doc.setTextColor(...grayColor);
    doc.text(cat?.name || 'Deduction', dedLeft, yDed);
    doc.setTextColor(...darkColor);
    doc.text(`£${(item.amount || 0).toFixed(2)}`, dedValueRight, yDed, { align: 'right' });
    totalDeductions += (item.amount || 0);
    yDed += 7;
  });
  
  y = Math.max(y, yDed) + 10;
  
  doc.setDrawColor(...grayColor);
  doc.setLineWidth(0.2);
  doc.line(15, y, pageWidth - 15, y);
  
  y += 8;
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(22, 163, 74);
  doc.text('Total Earnings:', earningsLeft, y);
  doc.text(`£${totalEarnings.toFixed(2)}`, earningsValueLeft, y, { align: 'right' });
  
  doc.setTextColor(220, 38, 38);
  doc.text('Total Deductions:', dedLeft, y);
  doc.text(`£${totalDeductions.toFixed(2)}`, dedValueRight, y, { align: 'right' });
  
  y += 20;
  
  const netSalary = totalEarnings - totalDeductions;
  
  doc.setFillColor(...primaryColor);
  doc.roundedRect(15, y, pageWidth - 30, 25, 4, 4, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('NET SALARY', pageWidth / 2, y + 9, { align: 'center' });
  
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(`£${netSalary.toFixed(2)}`, pageWidth / 2, y + 20, { align: 'center' });
  
  y += 35;
  
  doc.setFillColor(...lightGray);
  doc.roundedRect(15, y, pageWidth - 30, 20, 3, 3, 'F');
  
  doc.setTextColor(...grayColor);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Payment Date:', 20, y + 8);
  doc.text('Payment Method:', 20, y + 15);
  
  doc.setTextColor(...darkColor);
  const payDate = format(new Date(record.month), 'dd MMMM yyyy');
  doc.text(payDate, 55, y + 8);
  doc.text('Bank Transfer', 55, y + 15);
  
  doc.setTextColor(...grayColor);
  doc.text('Reference:', pageWidth / 2 + 10, y + 8);
  doc.setTextColor(...darkColor);
  doc.text(`PAY-${format(new Date(record.month), 'yyyyMM')}-${employee?.id?.slice(0, 4) || '0000'}`, pageWidth / 2 + 35, y + 8);
  
  const footerY = doc.internal.pageSize.getHeight() - 20;
  doc.setDrawColor(...lightGray);
  doc.setLineWidth(0.5);
  doc.line(15, footerY - 5, pageWidth - 15, footerY - 5);
  
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text('This is a computer-generated payslip and does not require a signature.', pageWidth / 2, footerY, { align: 'center' });
  doc.text(`Generated on ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth / 2, footerY + 5, { align: 'center' });
  
  const fileName = `Payslip_${employee?.first_name || 'Employee'}_${employee?.last_name || ''}_${format(new Date(record.month), 'MMM_yyyy')}.pdf`;
  doc.save(fileName);
};

