import React, { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Settings, 
  MapPin, 
  Clock, 
  Globe, 
  Phone, 
  Mail, 
  Users, 
  Calendar,
  AlertCircle,
  CheckCircle,
  Save,
  Edit
} from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { 
  Restaurant, 
  UpdateRestaurantInput,
  Language 
} from '../../../server/src/schema';

interface RestaurantSettingsProps {
  restaurant: Restaurant;
  language?: Language;
  onUpdate?: (restaurant: Restaurant) => void;
}

const timezones = [
  'UTC',
  'Europe/Rome',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney'
];

const countries = [
  'Italy',
  'United States',
  'United Kingdom',
  'France',
  'Germany',
  'Spain',
  'Canada',
  'Australia',
  'Japan',
  'China'
];

const translations = {
  en: {
    restaurantSettings: 'Restaurant Settings',
    basicInformation: 'Basic Information',
    contactDetails: 'Contact Details',
    operatingHours: 'Operating Hours',
    bookingPolicies: 'Booking Policies',
    advancedSettings: 'Advanced Settings',
    restaurantName: 'Restaurant Name',
    description: 'Description',
    address: 'Address',
    city: 'City',
    country: 'Country',
    timezone: 'Timezone',
    email: 'Email',
    phone: 'Phone',
    website: 'Website',
    openingHours: 'Opening Hours',
    maxPartySize: 'Maximum Party Size',
    advanceBookingDays: 'Advance Booking Days',
    bookingWindowHours: 'Booking Window Hours',
    isActive: 'Restaurant Active',
    save: 'Save Changes',
    saving: 'Saving...',
    saved: 'Settings saved successfully',
    error: 'Error saving settings',
    loading: 'Loading...',
    monday: 'Monday',
    tuesday: 'Tuesday',
    wednesday: 'Wednesday',
    thursday: 'Thursday',
    friday: 'Friday',
    saturday: 'Saturday',
    sunday: 'Sunday',
    closed: 'Closed',
    open24h: '24 Hours',
    people: 'people',
    days: 'days',
    hours: 'hours',
    allowOnlineBooking: 'Allow Online Booking',
    requireConfirmation: 'Require Confirmation',
    enableWaitlist: 'Enable Waitlist',
    sendReminders: 'Send Reminders',
    autoConfirm: 'Auto Confirm',
    cancelationPolicy: 'Cancellation Policy',
    depositRequired: 'Deposit Required',
    specialRequests: 'Accept Special Requests'
  },
  it: {
    restaurantSettings: 'Impostazioni Ristorante',
    basicInformation: 'Informazioni Base',
    contactDetails: 'Dettagli Contatto',
    operatingHours: 'Orari Operativi',
    bookingPolicies: 'Politiche Prenotazione',
    advancedSettings: 'Impostazioni Avanzate',
    restaurantName: 'Nome Ristorante',
    description: 'Descrizione',
    address: 'Indirizzo',
    city: 'Città',
    country: 'Paese',
    timezone: 'Fuso Orario',
    email: 'Email',
    phone: 'Telefono',
    website: 'Sito Web',
    openingHours: 'Orari Apertura',
    maxPartySize: 'Dimensione Massima Gruppo',
    advanceBookingDays: 'Giorni Prenotazione Anticipata',
    bookingWindowHours: 'Ore Finestra Prenotazione',
    isActive: 'Ristorante Attivo',
    save: 'Salva Modifiche',
    saving: 'Salvataggio...',
    saved: 'Impostazioni salvate con successo',
    error: 'Errore nel salvare le impostazioni',
    loading: 'Caricamento...',
    monday: 'Lunedì',
    tuesday: 'Martedì',
    wednesday: 'Mercoledì',
    thursday: 'Giovedì',
    friday: 'Venerdì',
    saturday: 'Sabato',
    sunday: 'Domenica',
    closed: 'Chiuso',
    open24h: '24 Ore',
    people: 'persone',
    days: 'giorni',
    hours: 'ore',
    allowOnlineBooking: 'Consenti Prenotazioni Online',
    requireConfirmation: 'Richiedi Conferma',
    enableWaitlist: 'Abilita Lista Attesa',
    sendReminders: 'Invia Promemoria',
    autoConfirm: 'Conferma Automatica',
    cancelationPolicy: 'Politica Cancellazione',
    depositRequired: 'Deposito Richiesto',
    specialRequests: 'Accetta Richieste Speciali'
  }
};

export function RestaurantSettings({ restaurant, language = 'en', onUpdate }: RestaurantSettingsProps) {
  const [formData, setFormData] = useState<Partial<UpdateRestaurantInput>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const t = translations[language];

  // Initialize form data with restaurant data
  useEffect(() => {
    setFormData({
      id: restaurant.id,
      name: restaurant.name,
      description: restaurant.description,
      email: restaurant.email,
      phone: restaurant.phone,
      address: restaurant.address,
      city: restaurant.city,
      country: restaurant.country,
      timezone: restaurant.timezone,
      opening_hours: restaurant.opening_hours,
      booking_policies: restaurant.booking_policies,
      max_party_size: restaurant.max_party_size,
      advance_booking_days: restaurant.advance_booking_days,
      booking_window_hours: restaurant.booking_window_hours,
      is_active: restaurant.is_active
    });
  }, [restaurant]);

  const handleSave = async () => {
    setIsSaving(true);
    setMessage(null);
    
    try {
      const updatedRestaurant = await trpc.updateRestaurant.mutate(formData as UpdateRestaurantInput);
      setMessage({ type: 'success', text: t.saved });
      setIsEditing(false);
      
      if (onUpdate) {
        onUpdate(updatedRestaurant);
      }
    } catch (error) {
      console.error('Failed to update restaurant:', error);
      setMessage({ type: 'error', text: t.error });
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpeningHoursChange = (day: string, hours: string) => {
    setFormData(prev => ({
      ...prev,
      opening_hours: {
        ...prev.opening_hours,
        [day]: hours
      }
    }));
  };

  const handleBookingPolicyChange = (policy: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      booking_policies: {
        ...prev.booking_policies,
        [policy]: value.toString()
      }
    }));
  };

  const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  return (
    <div className="space-y-6">
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          {message.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t.restaurantSettings}</h2>
        <div className="flex gap-2">
          {!isEditing ? (
            <Button onClick={() => setIsEditing(true)} variant="outline">
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          ) : (
            <>
              <Button onClick={() => setIsEditing(false)} variant="outline">
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {t.saving}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {t.save}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      <Tabs defaultValue="basic" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="basic">{t.basicInformation}</TabsTrigger>
          <TabsTrigger value="hours">{t.operatingHours}</TabsTrigger>
          <TabsTrigger value="policies">{t.bookingPolicies}</TabsTrigger>
          <TabsTrigger value="advanced">{t.advancedSettings}</TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                {t.basicInformation}
              </CardTitle>
              <CardDescription>Basic information about your restaurant</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>{t.restaurantName} *</Label>
                  <Input
                    value={formData.name || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    disabled={!isEditing}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>{t.email} *</Label>
                  <Input
                    type="email"
                    value={formData.email || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    disabled={!isEditing}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label>{t.description}</Label>
                <Textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  disabled={!isEditing}
                  className="mt-1"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>{t.phone} *</Label>
                  <Input
                    type="tel"
                    value={formData.phone || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    disabled={!isEditing}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>{t.timezone} *</Label>
                  <Select 
                    value={formData.timezone || ''} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, timezone: value }))}
                    disabled={!isEditing}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map(tz => (
                        <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>{t.address} *</Label>
                <Input
                  value={formData.address || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  disabled={!isEditing}
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>{t.city} *</Label>
                  <Input
                    value={formData.city || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                    disabled={!isEditing}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>{t.country} *</Label>
                  <Select 
                    value={formData.country || ''} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, country: value }))}
                    disabled={!isEditing}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map(country => (
                        <SelectItem key={country} value={country}>{country}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hours" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                {t.openingHours}
              </CardTitle>
              <CardDescription>Set your restaurant's operating hours for each day</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {dayNames.map((day) => (
                <div key={day} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3 min-w-[120px]">
                    <Label className="font-medium capitalize">
                      {t[day as keyof typeof t]}
                    </Label>
                  </div>
                  <div className="flex-1 max-w-md">
                    <Input
                      value={formData.opening_hours?.[day] || ''}
                      onChange={(e) => handleOpeningHoursChange(day, e.target.value)}
                      placeholder="09:00-22:00 or Closed"
                      disabled={!isEditing}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="policies" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                {t.bookingPolicies}
              </CardTitle>
              <CardDescription>Configure your booking rules and policies</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>{t.maxPartySize} *</Label>
                  <Input
                    type="number"
                    value={formData.max_party_size || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_party_size: parseInt(e.target.value) || 0 }))}
                    disabled={!isEditing}
                    className="mt-1"
                    min="1"
                    max="50"
                  />
                  <p className="text-xs text-gray-500 mt-1">{t.people}</p>
                </div>
                
                <div>
                  <Label>{t.advanceBookingDays} *</Label>
                  <Input
                    type="number"
                    value={formData.advance_booking_days || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, advance_booking_days: parseInt(e.target.value) || 0 }))}
                    disabled={!isEditing}
                    className="mt-1"
                    min="0"
                    max="365"
                  />
                  <p className="text-xs text-gray-500 mt-1">{t.days}</p>
                </div>
                
                <div>
                  <Label>{t.bookingWindowHours} *</Label>
                  <Input
                    type="number"
                    value={formData.booking_window_hours || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, booking_window_hours: parseInt(e.target.value) || 0 }))}
                    disabled={!isEditing}
                    className="mt-1"
                    min="0"
                    max="72"
                  />
                  <p className="text-xs text-gray-500 mt-1">{t.hours}</p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium">Policy Settings</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    'allow_online_booking',
                    'require_confirmation',
                    'enable_waitlist',
                    'send_reminders',
                    'auto_confirm',
                    'deposit_required',
                    'accept_special_requests'
                  ].map((policy) => (
                    <div key={policy} className="flex items-center justify-between p-3 border rounded-lg">
                      <Label className="font-medium">
                        {t[policy.replace(/_/g, '') as keyof typeof t] || policy.replace(/_/g, ' ')}
                      </Label>
                      <Switch
                        checked={formData.booking_policies?.[policy] === 'true'}
                        onCheckedChange={(checked) => handleBookingPolicyChange(policy, checked)}
                        disabled={!isEditing}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                {t.advancedSettings}
              </CardTitle>
              <CardDescription>Advanced restaurant configuration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <Label className="font-medium">{t.isActive}</Label>
                  <p className="text-sm text-gray-600">
                    Controls whether your restaurant accepts new bookings
                  </p>
                </div>
                <Switch
                  checked={formData.is_active ?? true}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                  disabled={!isEditing}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Restaurant Status</Label>
                  <div className="mt-1">
                    <Badge variant={formData.is_active ? 'default' : 'secondary'}>
                      {formData.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label>Created</Label>
                  <p className="text-sm text-gray-600 mt-1">
                    {restaurant.created_at.toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div>
                <Label>Restaurant ID</Label>
                <Input
                  value={restaurant.id.toString()}
                  disabled
                  className="mt-1 bg-gray-50"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Use this ID for API integrations and support requests
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}