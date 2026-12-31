import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { AuditAction, AuditEntityType, UserRole } from '../types/hr';
import { db } from './firebase';

export const BOOTSTRAP_ADMIN_EMAIL = 'ghassan980917@gmail.com';

export function emailToRoleDocId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9]/g, '_');
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'مدير النظام',
  editor: 'محرر بيانات',
  viewer: 'مشاهد فقط',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'صلاحية كاملة: إضافة، تعديل، حذف، استعادة، إدارة المستخدمين والاطلاع على سجل التعديلات.',
  editor: 'إضافة وتعديل الموظفين والإجازات واستيراد الإكسل، دون صلاحية الحذف أو إدارة المستخدمين.',
  viewer: 'استعراض البيانات والبحث والطباعة والتصدير فقط دون أي تعديل أو حذف.',
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: 'إضافة',
  update: 'تعديل',
  delete: 'حذف',
  bulk_delete: 'حذف جماعي',
  import: 'استيراد Excel',
  bulk_update: 'تحديث جماعي',
  restore: 'استعادة نسخة',
  archive: 'ترحيل للأرشيف',
  role_change: 'تعديل صلاحية',
};

export const AUDIT_ENTITY_LABELS: Record<AuditEntityType, string> = {
  employee: 'موظف',
  leave: 'إجازة / إجراء',
  archive: 'أرشيف',
  backup: 'نسخة احتياطية',
  user_role: 'مستخدم / صلاحية',
};

export async function recordAuditLog(params: {
  user: User | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  entityName: string;
  summary: string;
}): Promise<void> {
  const { user, action, entityType, entityId, entityName, summary } = params;
  if (!user || !user.email) return;

  try {
    const payload: Record<string, unknown> = {
      action,
      entityType,
      entityId: (entityId || 'workspace').slice(0, 128),
      entityName: (entityName || 'غير محدد').slice(0, 160),
      summary: (summary || '—').slice(0, 400),
      actorUid: user.uid,
      actorEmail: user.email.slice(0, 200),
      createdAt: serverTimestamp(),
    };
    const displayName = (user.displayName || '').trim().slice(0, 120);
    if (displayName) {
      payload.actorName = displayName;
    }
    await addDoc(collection(db, 'audit_logs'), payload);
  } catch (err) {
    // Non-blocking audit logging: never fail user's primary action if audit write is delayed/denied
    console.warn('Audit log write skipped:', err);
  }
}
