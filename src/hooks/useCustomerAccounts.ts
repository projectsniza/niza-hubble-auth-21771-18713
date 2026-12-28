import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { logActivity } from '@/hooks/useActivityLogs';
import { balanceAfterPaymentChange } from '@/lib/customerBalance';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { todayUK } from '@/lib/ukDate';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export interface CustomerAccount {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  organization_id: string | null;
  branch_id: string;
  status: string;
  notes: string | null;
  created_at: string;
  branches?: { name: string } | null;
  organizations?: { name: string } | null;
}

export interface MonthlyAccount {
  id: string;
  customer_id: string;
  month_date: string;
  total_due: number;
  amount_paid: number;
  is_paid: boolean;
  paid_date: string | null;
  marked_paid_by: string | null;
  notes: string | null;
  branch_id: string;
  organization_id: string | null;
  created_at: string;
  items?: AccountItem[];
}

export interface AccountItem {
  id: string;
  monthly_account_id: string;
  description: string;
  amount: number;
  purchased_date: string | null;
  tax: number | null;
  discount: number | null;
  created_at: string;
}

export interface CustomerPayment {
  id: string;
  monthly_account_id: string;
  amount_paid: number;
  payment_date: string;
  payment_method: string | null;
  notes: string | null;
}

export interface CreateCustomerData {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  organization_id?: string;
  branch_id: string;
  notes?: string;
}

export interface CreateMonthlyData {
  customer_id: string;
  month_date: string;
  total_due: number;
  notes?: string;
  organization_id?: string;
  branch_id: string;
}

export interface CustomerPendingSummary {
  customer_id: string;
  pending_months: number;
  total_pending: number;
}

export function useCustomerAccounts(selectedOrg: string, selectedBranch: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customer-accounts', selectedOrg, selectedBranch],
    queryFn: async () => {
      return fetchAllPages<CustomerAccount>((from, to) => {
        let query = supabase
          .from('customer_accounts')
          .select('*, branches(name), organizations(name)');
        if (selectedOrg) query = query.eq('organization_id', selectedOrg);
        if (selectedBranch) query = query.eq('branch_id', selectedBranch);
        return query.order('created_at', { ascending: false }).order('id').range(from, to);
      });
    },
    enabled: !!user,
  });

  // Fetch pending monthly summaries for all visible customers
  const { data: pendingSummaries = [] } = useQuery({
    queryKey: ['customer-pending-summaries', customers.map(c => c.id).join(',')],
    queryFn: async () => {
      if (customers.length === 0) return [];
      const data = await fetchInBatches(customers.map(c => c.id), ids =>
        fetchAllPages((from, to) => supabase
          .from('customer_monthly_accounts')
          .select('customer_id, total_due, amount_paid, is_paid')
          .in('customer_id', ids)
          .eq('is_paid', false)
          .order('id')
          .range(from, to)));

      const summaryMap: Record<string, CustomerPendingSummary> = {};
      data.forEach(row => {
        if (!summaryMap[row.customer_id]) {
          summaryMap[row.customer_id] = { customer_id: row.customer_id, pending_months: 0, total_pending: 0 };
        }
        summaryMap[row.customer_id].pending_months += 1;
        summaryMap[row.customer_id].total_pending += Math.max(0, Number(row.total_due) - Number(row.amount_paid || 0));
      });
      return Object.values(summaryMap);
    },
    enabled: customers.length > 0,
  });

  const createCustomer = useMutation({
    mutationFn: async (data: CreateCustomerData) => {
      const { error } = await supabase.from('customer_accounts').insert({
        ...data,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-accounts'] });
      toast({ title: 'Customer created successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to create customer', description: error.message, variant: 'destructive' });
    },
  });

  const updateCustomer = useMutation({
    mutationFn: async ({ id, ...data }: Partial<CustomerAccount> & { id: string }) => {
      await updateRecord('customer_accounts', id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-accounts'] });
      toast({ title: 'Customer updated successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to update customer', description: error.message, variant: 'destructive' });
    },
  });

  const deleteCustomer = useMutation({
    mutationFn: async (id: string) => {
      await deleteRecord('customer_accounts', id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-accounts'] });
      toast({ title: 'Customer deleted' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to delete customer', description: error.message, variant: 'destructive' });
    },
  });

  return { customers, isLoading, createCustomer, updateCustomer, deleteCustomer, pendingSummaries };
}

export function useMonthlyAccounts(customerId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: monthlyAccounts = [], isLoading } = useQuery({
    queryKey: ['monthly-accounts', customerId],
    queryFn: async () => {
      if (!customerId) return [];
      const { data, error } = await supabase
        .from('customer_monthly_accounts')
        .select('*')
        .eq('customer_id', customerId)
        .order('month_date', { ascending: false });
      if (error) throw error;

      // Fetch items for each monthly account
      const monthlyIds = (data || []).map(m => m.id);
      let items: AccountItem[] = [];
      if (monthlyIds.length > 0) {
        const { data: itemsData, error: itemsError } = await supabase
          .from('customer_account_items')
          .select('*')
          .in('monthly_account_id', monthlyIds)
          .order('created_at', { ascending: true });
        if (itemsError) throw itemsError;
        items = (itemsData || []) as AccountItem[];
      }

      return (data || []).map(m => ({
        ...m,
        total_due: Number(m.total_due),
        amount_paid: Number(m.amount_paid || 0),
        items: items.filter(i => i.monthly_account_id === m.id),
      })) as MonthlyAccount[];
    },
    enabled: !!customerId && !!user,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['customer-payments', customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_payments')
        .select('id, monthly_account_id, amount_paid, payment_date, payment_method, notes, month:customer_monthly_accounts!inner(customer_id)')
        .eq('month.customer_id', customerId!)
        .order('payment_date', { ascending: false })
        .order('id');
      if (error) throw error;
      return (data || []).map(p => ({ ...p, amount_paid: Number(p.amount_paid) })) as CustomerPayment[];
    },
    enabled: !!customerId && !!user,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['monthly-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['customer-payments'] });
    queryClient.invalidateQueries({ queryKey: ['customer-pending-summaries'] });
  };

  /**
   * Records a payment and adds it to the month's balance. Both are saved or neither is: if the balance
   * cannot be updated, the payment is taken out again. The balance is read fresh and only changed if
   * nobody else changed it in between, so two payments made at the same time both count.
   */
  const recordPayment = async (payment: {
    monthlyId: string; amount: number; date: string; method: string; notes: string | null; settleInFull?: boolean;
  }) => {
    const { data: saved, error } = await supabase.from('customer_payments').insert({
      monthly_account_id: payment.monthlyId,
      amount_paid: payment.amount,
      payment_date: payment.date,
      payment_method: payment.method,
      notes: payment.notes,
      recorded_by: user?.id,
    }).select('id').single();
    if (error) throw error;

    try {
      let done = false;
      for (let attempt = 0; attempt < 4 && !done; attempt++) {
        const { data: month, error: monthError } = await supabase
          .from('customer_monthly_accounts')
          .select('total_due, amount_paid, is_paid, paid_date, marked_paid_by')
          .eq('id', payment.monthlyId)
          .single();
        if (monthError) throw monthError;

        const newPaid = Math.round((Number(month.amount_paid || 0) + payment.amount) * 100) / 100;
        const nowPaid = payment.settleInFull || newPaid >= Number(month.total_due);
        let update = supabase.from('customer_monthly_accounts').update({
          amount_paid: payment.settleInFull ? month.total_due : newPaid,
          is_paid: nowPaid || month.is_paid,
          paid_date: nowPaid ? payment.date : month.is_paid ? month.paid_date : null,
          marked_paid_by: nowPaid ? user?.id : month.is_paid ? month.marked_paid_by : null,
        }).eq('id', payment.monthlyId);
        update = month.amount_paid === null ? update.is('amount_paid', null) : update.eq('amount_paid', month.amount_paid);
        const { data: changed, error: updateError } = await update.select('id');
        if (updateError) throw updateError;
        done = !!changed?.length;
      }
      if (!done) throw new Error('the month could not be updated');
    } catch (balanceError) {
      const reason = changeErrorMessage(balanceError, 'unknown error');
      try {
        await deleteRecord('customer_payments', saved.id);
      } catch {
        refresh();
        throw new Error(`The payment was saved, but the balance was not updated (${reason}). Do not record it again; ask a Super Admin to correct this month.`);
      }
      throw new Error(`The payment was not recorded: ${reason}`);
    }
    refresh();
  };

  // Who changed which money record, from what to what. Shown in the admin activity log.
  const recordChange = async (title: string, description: string, monthlyAccountId: string) => {
    if (!user) return;
    await logActivity({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      activityType: 'customer_account_change',
      activityCategory: 'customer_accounts',
      title,
      description: `${user.name}: ${description}`,
      metadata: { customer_id: customerId, monthly_account_id: monthlyAccountId },
    });
  };

  /** Corrects (changes) or removes (null) a payment, and puts the month's balance right. */
  const changePayment = async (payment: CustomerPayment, changes: Partial<Omit<CustomerPayment, 'id' | 'monthly_account_id'>> | null) => {
    // Work from the stored figures, not from what this screen loaded earlier.
    const [monthRes, paymentsRes] = await Promise.all([
      supabase.from('customer_monthly_accounts').select('total_due, amount_paid, is_paid').eq('id', payment.monthly_account_id).single(),
      supabase.from('customer_payments').select('id, amount_paid').eq('monthly_account_id', payment.monthly_account_id),
    ]);
    if (monthRes.error) throw monthRes.error;
    if (paymentsRes.error) throw paymentsRes.error;
    const stored = paymentsRes.data.find(p => p.id === payment.id);
    if (!stored) throw new Error('This payment no longer exists. Refresh the page.');

    const oldAmount = Number(stored.amount_paid);
    const newAmount = changes ? changes.amount_paid ?? oldAmount : 0;
    const before = paymentsRes.data.reduce((sum, p) => sum + Number(p.amount_paid), 0);
    const month = monthRes.data;
    const balance = balanceAfterPaymentChange(
      { totalDue: Number(month.total_due), amountPaid: Number(month.amount_paid || 0), isPaid: month.is_paid },
      before,
      before - oldAmount + newAmount,
    );

    if (changes) await updateRecord('customer_payments', payment.id, changes);
    else await deleteRecord('customer_payments', payment.id);

    if (newAmount !== oldAmount) {
      try {
        await updateRecord('customer_monthly_accounts', payment.monthly_account_id, {
          amount_paid: balance.amountPaid,
          is_paid: balance.isPaid,
          ...(balance.isPaid === month.is_paid ? {} : {
            paid_date: balance.isPaid ? (changes?.payment_date || payment.payment_date) : null,
            marked_paid_by: balance.isPaid ? user?.id : null,
          }),
        });
      } catch (error) {
        refresh();
        throw new Error(`The payment was changed, but the month's balance was not: ${changeErrorMessage(error, 'unknown error')}`);
      }
    }

    const was = `£${oldAmount.toFixed(2)} on ${payment.payment_date}`;
    await recordChange(
      changes ? 'Customer payment edited' : 'Customer payment deleted',
      changes ? `${was} changed to £${newAmount.toFixed(2)} on ${changes.payment_date || payment.payment_date}` : `${was} deleted`,
      payment.monthly_account_id,
    );
    refresh();
  };

  const deleteMonthly = async (month: MonthlyAccount) => {
    await deleteRecord('customer_monthly_accounts', month.id);
    await recordChange('Customer month deleted', `${month.month_date.slice(0, 7)} deleted (total due £${month.total_due.toFixed(2)}, paid £${month.amount_paid.toFixed(2)})`, month.id);
    refresh();
  };

  const updateItem = async (item: AccountItem, changes: Partial<AccountItem>) => {
    await updateRecord('customer_account_items', item.id, changes);
    refresh();
  };

  const createMonthly = useMutation({
    mutationFn: async (data: CreateMonthlyData) => {
      const { error } = await supabase.from('customer_monthly_accounts').insert({
        ...data,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Monthly record added' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to add monthly record', description: error.message, variant: 'destructive' });
    },
  });

  const updateMonthly = useMutation({
    mutationFn: async ({ id, ...data }: Partial<MonthlyAccount> & { id: string }) => {
      const updateData: Record<string, unknown> = {};
      if (data.total_due !== undefined) updateData.total_due = data.total_due;
      if (data.is_paid !== undefined) updateData.is_paid = data.is_paid;
      if (data.paid_date !== undefined) updateData.paid_date = data.paid_date;
      if (data.marked_paid_by !== undefined) updateData.marked_paid_by = data.marked_paid_by;
      if (data.notes !== undefined) updateData.notes = data.notes;

      await updateRecord('customer_monthly_accounts', id, updateData);
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Monthly record updated' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to update', description: error.message, variant: 'destructive' });
    },
  });

  const addItem = useMutation({
    mutationFn: async (data: { monthly_account_id: string; description: string; amount: number; purchased_date?: string; tax?: number; discount?: number }) => {
      const { error } = await supabase.from('customer_account_items').insert(data);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Item added' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to add item', description: error.message, variant: 'destructive' });
    },
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      await deleteRecord('customer_account_items', id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monthly-accounts'] });
    },
  });

  const markPaid = useMutation({
    mutationFn: async ({ id, isPaid, paidDate }: { id: string; isPaid: boolean; paidDate?: string }) => {
      await updateRecord('customer_monthly_accounts', id, {
        is_paid: isPaid,
        paid_date: isPaid ? (paidDate || todayUK()) : null,
        marked_paid_by: isPaid ? user?.id : null,
      });
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Payment status updated' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to update payment', description: error.message, variant: 'destructive' });
    },
  });

  return { monthlyAccounts, isLoading, payments, recordPayment, changePayment, deleteMonthly, updateItem, createMonthly, updateMonthly, addItem, deleteItem, markPaid };
}
