import React, { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CalendarIcon, Clock, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { CreateReservationInput, Language } from '../../../server/src/schema';

interface BookingWidgetProps {
  tenantId: number;
  language?: Language;
  onBookingComplete?: (confirmationCode: string) => void;
}

interface TimeSlot {
  time: string;
  available: boolean;
  partySize?: number;
}

// Mock time slots - in real app this would come from availability API
const generateTimeSlots = (date: Date, partySize: number): TimeSlot[] => {
  const slots: TimeSlot[] = [];
  const startHour = 17; // 5 PM
  const endHour = 22; // 10 PM
  
  for (let hour = startHour; hour <= endHour; hour++) {
    for (let minutes of ['00', '30']) {
      const timeString = `${hour.toString().padStart(2, '0')}:${minutes}`;
      // Mock availability logic
      const available = Math.random() > 0.3; // 70% chance of availability
      slots.push({
        time: timeString,
        available,
        partySize
      });
    }
  }
  
  return slots;
};

const translations = {
  en: {
    bookTable: 'Book a Table',
    selectDate: 'Select Date',
    selectTime: 'Select Time',
    partySize: 'Party Size',
    guestDetails: 'Guest Details',
    firstName: 'First Name',
    lastName: 'Last Name',
    email: 'Email',
    phone: 'Phone',
    specialRequests: 'Special Requests',
    makeReservation: 'Make Reservation',
    bookingConfirmation: 'Booking Confirmation',
    confirmationCode: 'Confirmation Code',
    thankYou: 'Thank you for your reservation!',
    checkEmail: 'Please check your email for confirmation details.',
    noAvailability: 'No availability for selected date and party size',
    tryDifferentDate: 'Please try a different date or party size',
    availableSlots: 'Available Time Slots',
    required: 'Required',
    optional: 'Optional',
    people: 'people',
    loading: 'Processing...',
    error: 'Error',
    pleaseFillRequired: 'Please fill in all required fields',
    invalidEmail: 'Please enter a valid email address',
    bookingFailed: 'Booking failed. Please try again.',
    guest: 'guest',
    guests: 'guests'
  },
  it: {
    bookTable: 'Prenota un Tavolo',
    selectDate: 'Seleziona Data',
    selectTime: 'Seleziona Orario',
    partySize: 'Numero Ospiti',
    guestDetails: 'Dettagli Ospite',
    firstName: 'Nome',
    lastName: 'Cognome',
    email: 'Email',
    phone: 'Telefono',
    specialRequests: 'Richieste Speciali',
    makeReservation: 'Prenota',
    bookingConfirmation: 'Conferma Prenotazione',
    confirmationCode: 'Codice Conferma',
    thankYou: 'Grazie per la tua prenotazione!',
    checkEmail: 'Controlla la tua email per i dettagli della conferma.',
    noAvailability: 'Nessuna disponibilità per data e numero ospiti selezionati',
    tryDifferentDate: 'Prova una data diversa o un numero diverso di ospiti',
    availableSlots: 'Orari Disponibili',
    required: 'Obbligatorio',
    optional: 'Opzionale',
    people: 'persone',
    loading: 'Elaborazione...',
    error: 'Errore',
    pleaseFillRequired: 'Compila tutti i campi obbligatori',
    invalidEmail: 'Inserisci un indirizzo email valido',
    bookingFailed: 'Prenotazione fallita. Riprova.',
    guest: 'ospite',
    guests: 'ospiti'
  }
};

export function BookingWidget({ tenantId, language = 'en', onBookingComplete }: BookingWidgetProps) {
  const [step, setStep] = useState<'date' | 'time' | 'details' | 'confirmation'>('date');
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [partySize, setPartySize] = useState<number>(2);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [confirmationCode, setConfirmationCode] = useState<string>('');
  
  const [guestDetails, setGuestDetails] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    specialRequests: ''
  });

  const t = translations[language];

  const checkAvailability = useCallback(async (date: Date, size: number) => {
    setIsLoading(true);
    try {
      // In real app, this would call the availability API
      // const availability = await trpc.checkAvailability.query({
      //   tenantId,
      //   date,
      //   partySize: size
      // });
      
      // Mock implementation
      const slots = generateTimeSlots(date, size);
      setAvailableSlots(slots);
    } catch (error) {
      console.error('Failed to check availability:', error);
      setError('Failed to check availability');
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (selectedDate) {
      checkAvailability(selectedDate, partySize);
    }
  }, [selectedDate, partySize, checkAvailability]);

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      setSelectedDate(date);
      setSelectedTime('');
      setStep('time');
    }
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
    setStep('details');
  };

  const validateForm = (): boolean => {
    if (!guestDetails.firstName || !guestDetails.lastName || !guestDetails.email || !guestDetails.phone) {
      setError(t.pleaseFillRequired);
      return false;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(guestDetails.email)) {
      setError(t.invalidEmail);
      return false;
    }
    
    return true;
  };

  const handleBooking = async () => {
    setError('');
    
    if (!validateForm() || !selectedDate || !selectedTime) {
      return;
    }

    setIsLoading(true);
    try {
      const reservationData: CreateReservationInput = {
        tenant_id: tenantId,
        customer_id: 1, // This would come from user authentication
        reservation_date: selectedDate,
        reservation_time: selectedTime,
        party_size: partySize,
        customer_name: `${guestDetails.firstName} ${guestDetails.lastName}`,
        customer_email: guestDetails.email,
        customer_phone: guestDetails.phone,
        special_requests: guestDetails.specialRequests || undefined
      };

      const reservation = await trpc.createReservation.mutate(reservationData);
      setConfirmationCode(reservation.confirmation_code);
      setStep('confirmation');
      
      if (onBookingComplete) {
        onBookingComplete(reservation.confirmation_code);
      }
    } catch (error) {
      console.error('Booking failed:', error);
      setError(t.bookingFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const resetBooking = () => {
    setStep('date');
    setSelectedDate(undefined);
    setSelectedTime('');
    setPartySize(2);
    setGuestDetails({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      specialRequests: ''
    });
    setError('');
    setConfirmationCode('');
  };

  if (step === 'confirmation') {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
          <CardTitle className="text-green-700">{t.bookingConfirmation}</CardTitle>
          <CardDescription>
            {t.thankYou}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <Label className="text-sm text-gray-600">{t.confirmationCode}</Label>
            <div className="mt-1 p-3 bg-gray-100 rounded-lg">
              <code className="text-lg font-bold text-blue-600">{confirmationCode}</code>
            </div>
          </div>
          
          <div className="space-y-2 text-sm text-gray-600">
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{selectedDate?.toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Time:</span>
              <span>{selectedTime}</span>
            </div>
            <div className="flex justify-between">
              <span>Party Size:</span>
              <span>{partySize} {partySize === 1 ? t.guest : t.guests}</span>
            </div>
            <div className="flex justify-between">
              <span>Name:</span>
              <span>{guestDetails.firstName} {guestDetails.lastName}</span>
            </div>
          </div>
          
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-sm">
              {t.checkEmail}
            </AlertDescription>
          </Alert>
          
          <Button onClick={resetBooking} variant="outline" className="w-full">
            Make Another Reservation
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarIcon className="w-5 h-5" />
          {t.bookTable}
        </CardTitle>
        <CardDescription>
          Book a table at our restaurant
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Step 1: Date Selection */}
        {step === 'date' && (
          <div className="space-y-4">
            <div>
              <Label>{t.partySize}</Label>
              <Select value={partySize.toString()} onValueChange={(value) => setPartySize(parseInt(value))}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(size => (
                    <SelectItem key={size} value={size.toString()}>
                      {size} {size === 1 ? t.guest : t.guests}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>{t.selectDate}</Label>
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleDateSelect}
                disabled={(date) => date < new Date()}
                className="mt-2"
              />
            </div>
          </div>
        )}

        {/* Step 2: Time Selection */}
        {step === 'time' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">{t.availableSlots}</h3>
                <p className="text-sm text-gray-600">
                  {selectedDate?.toLocaleDateString()} • {partySize} {partySize === 1 ? t.guest : t.guests}
                </p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setStep('date')}
              >
                Change
              </Button>
            </div>

            {availableSlots.filter(slot => slot.available).length === 0 ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {t.noAvailability}. {t.tryDifferentDate}.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {availableSlots
                  .filter(slot => slot.available)
                  .map(slot => (
                    <Button
                      key={slot.time}
                      variant={selectedTime === slot.time ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleTimeSelect(slot.time)}
                      className="text-sm"
                    >
                      {slot.time}
                    </Button>
                  ))
                }
              </div>
            )}
          </div>
        )}

        {/* Step 3: Guest Details */}
        {step === 'details' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">{t.guestDetails}</h3>
                <p className="text-sm text-gray-600">
                  {selectedDate?.toLocaleDateString()} at {selectedTime} • {partySize} {partySize === 1 ? t.guest : t.guests}
                </p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setStep('time')}
              >
                Change
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t.firstName} <span className="text-red-500">*</span></Label>
                <Input
                  value={guestDetails.firstName}
                  onChange={(e) => setGuestDetails(prev => ({ ...prev, firstName: e.target.value }))}
                  placeholder={t.firstName}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>{t.lastName} <span className="text-red-500">*</span></Label>
                <Input
                  value={guestDetails.lastName}
                  onChange={(e) => setGuestDetails(prev => ({ ...prev, lastName: e.target.value }))}
                  placeholder={t.lastName}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label>{t.email} <span className="text-red-500">*</span></Label>
              <Input
                type="email"
                value={guestDetails.email}
                onChange={(e) => setGuestDetails(prev => ({ ...prev, email: e.target.value }))}
                placeholder="your@email.com"
                className="mt-1"
              />
            </div>

            <div>
              <Label>{t.phone} <span className="text-red-500">*</span></Label>
              <Input
                type="tel"
                value={guestDetails.phone}
                onChange={(e) => setGuestDetails(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+1 (555) 123-4567"
                className="mt-1"
              />
            </div>

            <div>
              <Label>{t.specialRequests} <span className="text-gray-400">({t.optional})</span></Label>
              <Textarea
                value={guestDetails.specialRequests}
                onChange={(e) => setGuestDetails(prev => ({ ...prev, specialRequests: e.target.value }))}
                placeholder="Dietary restrictions, birthday celebration, etc."
                className="mt-1"
                rows={3}
              />
            </div>

            <Button 
              onClick={handleBooking} 
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  {t.loading}
                </div>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {t.makeReservation}
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}