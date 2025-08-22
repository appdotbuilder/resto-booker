import React, { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, Phone, Mail, Clock, Users, Edit, Trash2, CheckCircle, X, AlertCircle, Plus, Search, Filter } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Reservation, ReservationStatus, UpdateReservationInput, CreateReservationInput, Language } from '../../../server/src/schema';

interface ReservationManagerProps {
  tenantId: number;
  language?: Language;
  userRole: 'restaurant_owner' | 'staff';
  userId: number;
}

const translations = {
  en: {
    reservationManagement: 'Reservation Management',
    newReservation: 'New Reservation',
    searchReservations: 'Search reservations...',
    filterBy: 'Filter by',
    allStatuses: 'All Statuses',
    today: 'Today',
    thisWeek: 'This Week',
    pending: 'Pending',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
    noShow: 'No Show',
    editReservation: 'Edit Reservation',
    cancelReservation: 'Cancel Reservation',
    confirmReservation: 'Confirm Reservation',
    markCompleted: 'Mark Completed',
    markNoShow: 'Mark No Show',
    deleteReservation: 'Delete Reservation',
    customerDetails: 'Customer Details',
    reservationDetails: 'Reservation Details',
    internalNotes: 'Internal Notes',
    tableNumber: 'Table Number',
    confirmationCode: 'Confirmation Code',
    createdBy: 'Created By',
    lastUpdated: 'Last Updated',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    confirm: 'Confirm',
    loading: 'Loading...',
    saving: 'Saving...',
    deleting: 'Deleting...',
    noReservations: 'No reservations found',
    createFirstReservation: 'Create your first reservation',
    reservationSaved: 'Reservation saved successfully',
    reservationDeleted: 'Reservation deleted successfully',
    reservationCancelled: 'Reservation cancelled successfully',
    errorSaving: 'Error saving reservation',
    errorDeleting: 'Error deleting reservation',
    errorCancelling: 'Error cancelling reservation',
    confirmDelete: 'Are you sure you want to delete this reservation?',
    confirmCancel: 'Are you sure you want to cancel this reservation?',
    customerName: 'Customer Name',
    customerEmail: 'Customer Email',
    customerPhone: 'Customer Phone',
    reservationDate: 'Reservation Date',
    reservationTime: 'Reservation Time',
    partySize: 'Party Size',
    specialRequests: 'Special Requests',
    status: 'Status',
    actions: 'Actions',
    addReservation: 'Add Reservation',
    editTitle: 'Edit Reservation #',
    createTitle: 'Create New Reservation',
    people: 'people',
    guests: 'guests'
  },
  it: {
    reservationManagement: 'Gestione Prenotazioni',
    newReservation: 'Nuova Prenotazione',
    searchReservations: 'Cerca prenotazioni...',
    filterBy: 'Filtra per',
    allStatuses: 'Tutti gli Stati',
    today: 'Oggi',
    thisWeek: 'Questa Settimana',
    pending: 'In Attesa',
    confirmed: 'Confermata',
    cancelled: 'Cancellata',
    completed: 'Completata',
    noShow: 'Non Presentato',
    editReservation: 'Modifica Prenotazione',
    cancelReservation: 'Cancella Prenotazione',
    confirmReservation: 'Conferma Prenotazione',
    markCompleted: 'Segna Completata',
    markNoShow: 'Segna Non Presentato',
    deleteReservation: 'Elimina Prenotazione',
    customerDetails: 'Dettagli Cliente',
    reservationDetails: 'Dettagli Prenotazione',
    internalNotes: 'Note Interne',
    tableNumber: 'Numero Tavolo',
    confirmationCode: 'Codice Conferma',
    createdBy: 'Creato Da',
    lastUpdated: 'Ultimo Aggiornamento',
    save: 'Salva',
    cancel: 'Annulla',
    delete: 'Elimina',
    confirm: 'Conferma',
    loading: 'Caricamento...',
    saving: 'Salvataggio...',
    deleting: 'Eliminazione...',
    noReservations: 'Nessuna prenotazione trovata',
    createFirstReservation: 'Crea la tua prima prenotazione',
    reservationSaved: 'Prenotazione salvata con successo',
    reservationDeleted: 'Prenotazione eliminata con successo',
    reservationCancelled: 'Prenotazione cancellata con successo',
    errorSaving: 'Errore nel salvare la prenotazione',
    errorDeleting: 'Errore nell\'eliminare la prenotazione',
    errorCancelling: 'Errore nel cancellare la prenotazione',
    confirmDelete: 'Sei sicuro di voler eliminare questa prenotazione?',
    confirmCancel: 'Sei sicuro di voler cancellare questa prenotazione?',
    customerName: 'Nome Cliente',
    customerEmail: 'Email Cliente',
    customerPhone: 'Telefono Cliente',
    reservationDate: 'Data Prenotazione',
    reservationTime: 'Ora Prenotazione',
    partySize: 'Numero Ospiti',
    specialRequests: 'Richieste Speciali',
    status: 'Stato',
    actions: 'Azioni',
    addReservation: 'Aggiungi Prenotazione',
    editTitle: 'Modifica Prenotazione #',
    createTitle: 'Crea Nuova Prenotazione',
    people: 'persone',
    guests: 'ospiti'
  }
};

export function ReservationManager({ tenantId, language = 'en', userRole, userId }: ReservationManagerProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [filteredReservations, setFilteredReservations] = useState<Reservation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReservationStatus | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week'>('all');
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ type: 'delete' | 'cancel'; reservation: Reservation } | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const t = translations[language];

  const [formData, setFormData] = useState<Partial<CreateReservationInput>>({
    tenant_id: tenantId,
    customer_id: 1, // This would come from customer selection
    reservation_date: new Date(),
    reservation_time: '',
    party_size: 2,
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    special_requests: undefined,
    created_by: userId
  });

  const loadReservations = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await trpc.getReservations.query({
        tenant_id: tenantId,
        page: 1,
        limit: 100
      });
      setReservations(data);
      setFilteredReservations(data);
    } catch (error) {
      console.error('Failed to load reservations:', error);
      setMessage({ type: 'error', text: 'Failed to load reservations' });
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  // Filter reservations based on search term, status, and date
  useEffect(() => {
    let filtered = reservations;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(reservation =>
        reservation.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        reservation.customer_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        reservation.customer_phone.includes(searchTerm) ||
        reservation.confirmation_code.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(reservation => reservation.status === statusFilter);
    }

    // Date filter
    if (dateFilter !== 'all') {
      const today = new Date();
      const todayStr = today.toISOString().split('T')[0];
      
      if (dateFilter === 'today') {
        filtered = filtered.filter(reservation =>
          reservation.reservation_date.toISOString().split('T')[0] === todayStr
        );
      } else if (dateFilter === 'week') {
        const weekFromNow = new Date();
        weekFromNow.setDate(today.getDate() + 7);
        filtered = filtered.filter(reservation =>
          reservation.reservation_date >= today && reservation.reservation_date <= weekFromNow
        );
      }
    }

    setFilteredReservations(filtered);
  }, [reservations, searchTerm, statusFilter, dateFilter]);

  const getStatusBadge = (status: ReservationStatus) => {
    const statusColors = {
      pending: 'bg-yellow-500 hover:bg-yellow-600',
      confirmed: 'bg-green-500 hover:bg-green-600',
      cancelled: 'bg-red-500 hover:bg-red-600',
      completed: 'bg-blue-500 hover:bg-blue-600',
      no_show: 'bg-gray-500 hover:bg-gray-600'
    };
    return (
      <Badge className={`${statusColors[status]} text-white cursor-pointer`}>
        {status === 'no_show' ? t.noShow : t[status]}
      </Badge>
    );
  };

  const handleSaveReservation = async () => {
    if (!formData.customer_name || !formData.customer_email || !formData.customer_phone || 
        !formData.reservation_time || !formData.reservation_date) {
      setMessage({ type: 'error', text: 'Please fill in all required fields' });
      return;
    }

    setIsSaving(true);
    try {
      if (editingReservation) {
        // Update existing reservation
        const updateData: UpdateReservationInput = {
          id: editingReservation.id,
          customer_name: formData.customer_name,
          customer_email: formData.customer_email,
          customer_phone: formData.customer_phone,
          reservation_date: formData.reservation_date,
          reservation_time: formData.reservation_time,
          party_size: formData.party_size,
          special_requests: formData.special_requests || undefined,
          status: (formData as any).status || editingReservation.status,
          internal_notes: (formData as any).internal_notes || undefined,
          table_number: (formData as any).table_number || undefined
        };
        await trpc.updateReservation.mutate(updateData);
      } else {
        // Create new reservation
        await trpc.createReservation.mutate(formData as CreateReservationInput);
      }
      
      setMessage({ type: 'success', text: t.reservationSaved });
      setEditingReservation(null);
      setIsCreating(false);
      resetForm();
      loadReservations();
    } catch (error) {
      console.error('Failed to save reservation:', error);
      setMessage({ type: 'error', text: t.errorSaving });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteReservation = async (reservation: Reservation) => {
    setIsSaving(true);
    try {
      // Note: Using cancelReservation instead of a dedicated delete endpoint
      await trpc.cancelReservation.mutate({
        reservationId: reservation.id,
        userId: userId
      });
      setMessage({ type: 'success', text: t.reservationDeleted });
      setConfirmAction(null);
      loadReservations();
    } catch (error) {
      console.error('Failed to delete reservation:', error);
      setMessage({ type: 'error', text: t.errorDeleting });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStatus = async (reservation: Reservation, newStatus: ReservationStatus) => {
    setIsSaving(true);
    try {
      const updateData: UpdateReservationInput = {
        id: reservation.id,
        status: newStatus
      };
      await trpc.updateReservation.mutate(updateData);
      setMessage({ type: 'success', text: `Reservation ${newStatus}`});
      loadReservations();
    } catch (error) {
      console.error('Failed to update status:', error);
      setMessage({ type: 'error', text: 'Failed to update status' });
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      tenant_id: tenantId,
      customer_id: 1,
      reservation_date: new Date(),
      reservation_time: '',
      party_size: 2,
      customer_name: '',
      customer_email: '',
      customer_phone: '',
      special_requests: undefined,
      created_by: userId
    });
  };

  const startEdit = (reservation: Reservation) => {
    setEditingReservation(reservation);
    setFormData({
      tenant_id: tenantId,
      customer_id: reservation.customer_id,
      reservation_date: reservation.reservation_date,
      reservation_time: reservation.reservation_time,
      party_size: reservation.party_size,
      customer_name: reservation.customer_name,
      customer_email: reservation.customer_email,
      customer_phone: reservation.customer_phone,
      special_requests: reservation.special_requests || undefined,
      created_by: userId,
      // Additional fields for editing
      status: reservation.status,
      internal_notes: reservation.internal_notes || undefined,
      table_number: reservation.table_number || undefined
    } as any);
    setIsCreating(true);
  };

  const startCreate = () => {
    resetForm();
    setEditingReservation(null);
    setIsCreating(true);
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
        <h2 className="text-2xl font-bold">{t.reservationManagement}</h2>
        <Button onClick={startCreate}>
          <Plus className="h-4 w-4 mr-2" />
          {t.newReservation}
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
                  placeholder={t.searchReservations}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder={t.filterBy} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allStatuses}</SelectItem>
                <SelectItem value="pending">{t.pending}</SelectItem>
                <SelectItem value="confirmed">{t.confirmed}</SelectItem>
                <SelectItem value="cancelled">{t.cancelled}</SelectItem>
                <SelectItem value="completed">{t.completed}</SelectItem>
                <SelectItem value="no_show">{t.noShow}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateFilter} onValueChange={(value) => setDateFilter(value as any)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dates</SelectItem>
                <SelectItem value="today">{t.today}</SelectItem>
                <SelectItem value="week">{t.thisWeek}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Reservations List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2">{t.loading}</span>
            </div>
          ) : filteredReservations.length === 0 ? (
            <div className="text-center p-8">
              <Calendar className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t.noReservations}</h3>
              <p className="text-gray-600 mb-4">{t.createFirstReservation}</p>
              <Button onClick={startCreate}>
                <Plus className="h-4 w-4 mr-2" />
                {t.addReservation}
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b bg-gray-50">
                  <tr>
                    <th className="text-left p-4 font-medium">{t.customerName}</th>
                    <th className="text-left p-4 font-medium">Date</th>
                    <th className="text-left p-4 font-medium">{t.reservationTime}</th>
                    <th className="text-left p-4 font-medium">{t.partySize}</th>
                    <th className="text-left p-4 font-medium">{t.status}</th>
                    <th className="text-left p-4 font-medium">{t.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReservations.map((reservation) => (
                    <tr key={reservation.id} className="border-b hover:bg-gray-50">
                      <td className="p-4">
                        <div>
                          <p className="font-medium">{reservation.customer_name}</p>
                          <div className="text-sm text-gray-600 space-y-1">
                            <div className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {reservation.customer_email}
                            </div>
                            <div className="flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {reservation.customer_phone}
                            </div>
                          </div>
                          {reservation.special_requests && (
                            <p className="text-xs text-gray-500 mt-1 truncate max-w-[200px]">
                              {reservation.special_requests}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="text-sm">
                          {reservation.reservation_date.toLocaleDateString()}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1 text-sm">
                          <Clock className="h-3 w-3" />
                          {reservation.reservation_time}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1 text-sm">
                          <Users className="h-3 w-3" />
                          {reservation.party_size}
                        </div>
                      </td>
                      <td className="p-4">
                        {getStatusBadge(reservation.status)}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startEdit(reservation)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          
                          {reservation.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 hover:text-green-700"
                              onClick={() => handleUpdateStatus(reservation, 'confirmed')}
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                          )}
                          
                          {(reservation.status === 'pending' || reservation.status === 'confirmed') && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => setConfirmAction({ type: 'cancel', reservation })}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          )}
                          
                          {userRole === 'restaurant_owner' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => setConfirmAction({ type: 'delete', reservation })}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={isCreating} onOpenChange={setIsCreating}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingReservation ? `${t.editTitle}${editingReservation.id}` : t.createTitle}
            </DialogTitle>
            <DialogDescription>
              {editingReservation ? 'Update reservation details' : 'Create a new reservation'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <Label>{t.customerName} *</Label>
              <Input
                value={formData.customer_name || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_name: e.target.value }))}
                placeholder="John Doe"
              />
            </div>
            <div>
              <Label>{t.customerEmail} *</Label>
              <Input
                type="email"
                value={formData.customer_email || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_email: e.target.value }))}
                placeholder="john@example.com"
              />
            </div>
            <div>
              <Label>{t.customerPhone} *</Label>
              <Input
                value={formData.customer_phone || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_phone: e.target.value }))}
                placeholder="+1 (555) 123-4567"
              />
            </div>
            <div>
              <Label>{t.partySize} *</Label>
              <Select 
                value={formData.party_size?.toString() || '2'} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, party_size: parseInt(value) }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1,2,3,4,5,6,7,8,9,10].map(size => (
                    <SelectItem key={size} value={size.toString()}>
                      {size} {size === 1 ? 'guest' : t.guests}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t.reservationDate} *</Label>
              <Input
                type="date"
                value={formData.reservation_date ? formData.reservation_date.toISOString().split('T')[0] : ''}
                onChange={(e) => setFormData(prev => ({ ...prev, reservation_date: new Date(e.target.value) }))}
              />
            </div>
            <div>
              <Label>{t.reservationTime} *</Label>
              <Input
                type="time"
                value={formData.reservation_time || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, reservation_time: e.target.value }))}
              />
            </div>
            
            {editingReservation && (
              <>
                <div>
                  <Label>{t.status}</Label>
                  <Select 
                    value={(formData as any).status || editingReservation.status} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">{t.pending}</SelectItem>
                      <SelectItem value="confirmed">{t.confirmed}</SelectItem>
                      <SelectItem value="cancelled">{t.cancelled}</SelectItem>
                      <SelectItem value="completed">{t.completed}</SelectItem>
                      <SelectItem value="no_show">{t.noShow}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t.tableNumber}</Label>
                  <Input
                    value={(formData as any).table_number || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, table_number: e.target.value || null }))}
                    placeholder="Table 12"
                  />
                </div>
              </>
            )}
          </div>
          
          <div className="space-y-4">
            <div>
              <Label>{t.specialRequests}</Label>
              <Textarea
                value={formData.special_requests || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, special_requests: e.target.value }))}
                placeholder="Dietary restrictions, special occasions, etc."
                rows={3}
              />
            </div>
            
            {editingReservation && (
              <div>
                <Label>{t.internalNotes}</Label>
                <Textarea
                  value={(formData as any).internal_notes || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, internal_notes: e.target.value || undefined }))}
                  placeholder="Internal staff notes..."
                  rows={3}
                />
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreating(false)}>
              {t.cancel}
            </Button>
            <Button onClick={handleSaveReservation} disabled={isSaving}>
              {isSaving ? t.saving : t.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialogs */}
      <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === 'delete' ? t.deleteReservation : t.cancelReservation}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.type === 'delete' ? t.confirmDelete : t.confirmCancel}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              {t.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmAction && handleDeleteReservation(confirmAction.reservation)}
              disabled={isSaving}
            >
              {isSaving ? t.deleting : t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}