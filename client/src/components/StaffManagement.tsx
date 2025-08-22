import React, { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  UserPlus, 
  Users, 
  Settings, 
  Shield, 
  Eye, 
  Edit, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  Search,
  Plus
} from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { 
  StaffMember, 
  CreateStaffMemberInput, 
  UpdateStaffMemberInput,
  Language 
} from '../../../server/src/schema';

interface StaffManagementProps {
  tenantId: number;
  language?: Language;
}

const permissions = [
  'view_reservations',
  'create_reservations',
  'edit_reservations',
  'cancel_reservations',
  'view_customers',
  'edit_customers',
  'view_analytics',
  'manage_tables',
  'send_notifications'
];

const positions = [
  'Manager',
  'Host/Hostess',
  'Server',
  'Bartender',
  'Chef',
  'Kitchen Staff',
  'Cleaner',
  'Security'
];

const translations = {
  en: {
    staffManagement: 'Staff Management',
    addStaffMember: 'Add Staff Member',
    searchStaff: 'Search staff members...',
    activeStaff: 'Active Staff',
    inactiveStaff: 'Inactive Staff',
    allStaff: 'All Staff',
    editStaffMember: 'Edit Staff Member',
    deleteStaffMember: 'Delete Staff Member',
    staffDetails: 'Staff Details',
    position: 'Position',
    permissions: 'Permissions',
    status: 'Status',
    actions: 'Actions',
    active: 'Active',
    inactive: 'Inactive',
    createdAt: 'Created At',
    lastUpdated: 'Last Updated',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    loading: 'Loading...',
    saving: 'Saving...',
    deleting: 'Deleting...',
    noStaff: 'No staff members found',
    addFirstStaff: 'Add your first staff member',
    staffSaved: 'Staff member saved successfully',
    staffDeleted: 'Staff member deleted successfully',
    errorSaving: 'Error saving staff member',
    errorDeleting: 'Error deleting staff member',
    errorLoading: 'Error loading staff members',
    confirmDelete: 'Are you sure you want to delete this staff member?',
    selectUser: 'Select User',
    selectPosition: 'Select Position',
    selectPermissions: 'Select Permissions',
    permissionsRequired: 'At least one permission is required',
    createTitle: 'Create New Staff Member',
    editTitle: 'Edit Staff Member',
    viewReservations: 'View Reservations',
    createReservations: 'Create Reservations',
    editReservations: 'Edit Reservations',
    cancelReservations: 'Cancel Reservations',
    viewCustomers: 'View Customers',
    editCustomers: 'Edit Customers',
    viewAnalytics: 'View Analytics',
    manageTables: 'Manage Tables',
    sendNotifications: 'Send Notifications',
    manager: 'Manager',
    hostHostess: 'Host/Hostess',
    server: 'Server',
    bartender: 'Bartender',
    chef: 'Chef',
    kitchenStaff: 'Kitchen Staff',
    cleaner: 'Cleaner',
    security: 'Security'
  },
  it: {
    staffManagement: 'Gestione Personale',
    addStaffMember: 'Aggiungi Membro Personale',
    searchStaff: 'Cerca membri del personale...',
    activeStaff: 'Personale Attivo',
    inactiveStaff: 'Personale Inattivo',
    allStaff: 'Tutto il Personale',
    editStaffMember: 'Modifica Membro Personale',
    deleteStaffMember: 'Elimina Membro Personale',
    staffDetails: 'Dettagli Personale',
    position: 'Posizione',
    permissions: 'Permessi',
    status: 'Stato',
    actions: 'Azioni',
    active: 'Attivo',
    inactive: 'Inattivo',
    createdAt: 'Creato il',
    lastUpdated: 'Ultimo Aggiornamento',
    save: 'Salva',
    cancel: 'Annulla',
    delete: 'Elimina',
    loading: 'Caricamento...',
    saving: 'Salvataggio...',
    deleting: 'Eliminazione...',
    noStaff: 'Nessun membro del personale trovato',
    addFirstStaff: 'Aggiungi il tuo primo membro del personale',
    staffSaved: 'Membro del personale salvato con successo',
    staffDeleted: 'Membro del personale eliminato con successo',
    errorSaving: 'Errore nel salvare il membro del personale',
    errorDeleting: 'Errore nell\'eliminare il membro del personale',
    errorLoading: 'Errore nel caricare i membri del personale',
    confirmDelete: 'Sei sicuro di voler eliminare questo membro del personale?',
    selectUser: 'Seleziona Utente',
    selectPosition: 'Seleziona Posizione',
    selectPermissions: 'Seleziona Permessi',
    permissionsRequired: 'È richiesto almeno un permesso',
    createTitle: 'Crea Nuovo Membro Personale',
    editTitle: 'Modifica Membro Personale',
    viewReservations: 'Visualizza Prenotazioni',
    createReservations: 'Crea Prenotazioni',
    editReservations: 'Modifica Prenotazioni',
    cancelReservations: 'Cancella Prenotazioni',
    viewCustomers: 'Visualizza Clienti',
    editCustomers: 'Modifica Clienti',
    viewAnalytics: 'Visualizza Analitiche',
    manageTables: 'Gestisci Tavoli',
    sendNotifications: 'Invia Notifiche',
    manager: 'Manager',
    hostHostess: 'Host/Hostess',
    server: 'Cameriere',
    bartender: 'Barista',
    chef: 'Chef',
    kitchenStaff: 'Personale Cucina',
    cleaner: 'Addetto Pulizie',
    security: 'Sicurezza'
  }
};

export function StaffManagement({ tenantId, language = 'en' }: StaffManagementProps) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [filteredStaff, setFilteredStaff] = useState<StaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<StaffMember | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const t = translations[language];

  const [formData, setFormData] = useState<Partial<CreateStaffMemberInput>>({
    tenant_id: tenantId,
    user_id: 0,
    position: '',
    permissions: []
  });

  const loadStaff = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await trpc.getStaffMembers.query({
        tenantId: tenantId
      });
      setStaff(data);
      setFilteredStaff(data);
    } catch (error) {
      console.error('Failed to load staff:', error);
      setMessage({ type: 'error', text: t.errorLoading });
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, t.errorLoading]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  // Filter staff based on search term and status
  useEffect(() => {
    let filtered = staff;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(member =>
        member.position.toLowerCase().includes(searchTerm.toLowerCase()) ||
        member.permissions.some(p => p.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Status filter
    if (statusFilter === 'active') {
      filtered = filtered.filter(member => member.is_active);
    } else if (statusFilter === 'inactive') {
      filtered = filtered.filter(member => !member.is_active);
    }

    setFilteredStaff(filtered);
  }, [staff, searchTerm, statusFilter]);

  const getPermissionLabel = (permission: string): string => {
    const permissionMap: { [key: string]: string } = {
      view_reservations: t.viewReservations,
      create_reservations: t.createReservations,
      edit_reservations: t.editReservations,
      cancel_reservations: t.cancelReservations,
      view_customers: t.viewCustomers,
      edit_customers: t.editCustomers,
      view_analytics: t.viewAnalytics,
      manage_tables: t.manageTables,
      send_notifications: t.sendNotifications
    };
    return permissionMap[permission] || permission;
  };

  const getPositionLabel = (position: string): string => {
    const positionMap: { [key: string]: string } = {
      Manager: t.manager,
      'Host/Hostess': t.hostHostess,
      Server: t.server,
      Bartender: t.bartender,
      Chef: t.chef,
      'Kitchen Staff': t.kitchenStaff,
      Cleaner: t.cleaner,
      Security: t.security
    };
    return positionMap[position] || position;
  };

  const handleSaveStaff = async () => {
    if (!formData.position || !formData.permissions?.length) {
      setMessage({ type: 'error', text: t.permissionsRequired });
      return;
    }

    setIsSaving(true);
    try {
      if (editingStaff) {
        // Update existing staff member
        const updateData: UpdateStaffMemberInput = {
          id: editingStaff.id,
          position: formData.position,
          permissions: formData.permissions,
          is_active: (formData as any).is_active ?? editingStaff.is_active
        };
        await trpc.updateStaffMember.mutate(updateData);
      } else {
        // Create new staff member
        await trpc.createStaffMember.mutate(formData as CreateStaffMemberInput);
      }
      
      setMessage({ type: 'success', text: t.staffSaved });
      setEditingStaff(null);
      setIsCreating(false);
      resetForm();
      loadStaff();
    } catch (error) {
      console.error('Failed to save staff:', error);
      setMessage({ type: 'error', text: t.errorSaving });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStaff = async (staff: StaffMember) => {
    setIsSaving(true);
    try {
      const updateData: UpdateStaffMemberInput = {
        id: staff.id,
        is_active: false
      };
      await trpc.updateStaffMember.mutate(updateData);
      setMessage({ type: 'success', text: t.staffDeleted });
      setConfirmDelete(null);
      loadStaff();
    } catch (error) {
      console.error('Failed to delete staff:', error);
      setMessage({ type: 'error', text: t.errorDeleting });
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      tenant_id: tenantId,
      user_id: 0,
      position: '',
      permissions: []
    });
  };

  const startEdit = (member: StaffMember) => {
    setEditingStaff(member);
    setFormData({
      ...member,
      tenant_id: tenantId
    });
    setIsCreating(true);
  };

  const startCreate = () => {
    resetForm();
    setEditingStaff(null);
    setIsCreating(true);
  };

  const handlePermissionChange = (permission: string, checked: boolean) => {
    setFormData(prev => {
      const permissions = prev.permissions || [];
      if (checked) {
        return { ...prev, permissions: [...permissions, permission] };
      } else {
        return { ...prev, permissions: permissions.filter(p => p !== permission) };
      }
    });
  };

  return (
    <div className="space-y-6">
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">{t.staffManagement}</h2>
        <Button onClick={startCreate}>
          <Plus className="h-4 w-4 mr-2" />
          {t.addStaffMember}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={t.searchStaff}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allStaff}</SelectItem>
                <SelectItem value="active">{t.activeStaff}</SelectItem>
                <SelectItem value="inactive">{t.inactiveStaff}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Staff List */}
      {isLoading ? (
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2">{t.loading}</span>
        </div>
      ) : filteredStaff.length === 0 ? (
        <Card>
          <CardContent className="text-center p-8">
            <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">{t.noStaff}</h3>
            <p className="text-gray-600 mb-4">{t.addFirstStaff}</p>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4 mr-2" />
              {t.addStaffMember}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((member) => (
            <Card key={member.id} className={!member.is_active ? 'opacity-75 bg-gray-50' : ''}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    <span>Staff #{member.id}</span>
                  </div>
                  <Badge variant={member.is_active ? 'default' : 'secondary'}>
                    {member.is_active ? t.active : t.inactive}
                  </Badge>
                </CardTitle>
                <CardDescription>{getPositionLabel(member.position)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600 mb-2 block">
                    {t.permissions}
                  </Label>
                  <div className="flex flex-wrap gap-1">
                    {member.permissions.map((permission) => (
                      <Badge key={permission} variant="outline" className="text-xs">
                        {getPermissionLabel(permission)}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="text-xs text-gray-500 space-y-1">
                  <p>{t.createdAt}: {member.created_at.toLocaleDateString()}</p>
                  <p>{t.lastUpdated}: {member.updated_at.toLocaleDateString()}</p>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startEdit(member)}
                  >
                    <Edit className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                  {member.is_active && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => setConfirmDelete(member)}
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Delete
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isCreating} onOpenChange={setIsCreating}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingStaff ? t.editTitle : t.createTitle}
            </DialogTitle>
            <DialogDescription>
              {editingStaff ? 'Update staff member details' : 'Add a new staff member to your team'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {!editingStaff && (
              <div>
                <Label>{t.selectUser} *</Label>
                <Select 
                  value={formData.user_id?.toString() || ''} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, user_id: parseInt(value) }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={t.selectUser} />
                  </SelectTrigger>
                  <SelectContent>
                    {/* In real app, load available users */}
                    <SelectItem value="1">User 1 (user1@email.com)</SelectItem>
                    <SelectItem value="2">User 2 (user2@email.com)</SelectItem>
                    <SelectItem value="3">User 3 (user3@email.com)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>{t.position} *</Label>
              <Select 
                value={formData.position || ''} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, position: value }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={t.selectPosition} />
                </SelectTrigger>
                <SelectContent>
                  {positions.map(position => (
                    <SelectItem key={position} value={position}>
                      {getPositionLabel(position)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {editingStaff && (
              <div>
                <Label>{t.status}</Label>
                <Select 
                  value={(formData as any).is_active?.toString() || 'true'} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, is_active: value === 'true' }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">{t.active}</SelectItem>
                    <SelectItem value="false">{t.inactive}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label className="text-sm font-medium mb-3 block">
                {t.permissions} *
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border rounded-lg">
                {permissions.map((permission) => (
                  <div key={permission} className="flex items-center space-x-2">
                    <Checkbox
                      id={permission}
                      checked={formData.permissions?.includes(permission) || false}
                      onCheckedChange={(checked) => 
                        handlePermissionChange(permission, checked as boolean)
                      }
                    />
                    <label
                      htmlFor={permission}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      {getPermissionLabel(permission)}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreating(false)}>
              {t.cancel}
            </Button>
            <Button onClick={handleSaveStaff} disabled={isSaving}>
              {isSaving ? t.saving : t.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!confirmDelete} onOpenChange={() => setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.deleteStaffMember}</DialogTitle>
            <DialogDescription>
              {t.confirmDelete}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              {t.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmDelete && handleDeleteStaff(confirmDelete)}
              disabled={isSaving}
            >
              {isSaving ? t.deleting : t.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}