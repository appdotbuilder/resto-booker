import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Calendar, Clock, Users, Settings, BarChart3, UserPlus, MapPin, Phone, Mail, Globe, CalendarCheck, ChefHat } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User, Restaurant, Reservation, CustomerProfile, StaffMember, UserRole, Language } from '../../server/src/schema';

// Import our new components
import { BookingWidget } from '@/components/BookingWidget';
import { ReservationManager } from '@/components/ReservationManager';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { StaffManagement } from '@/components/StaffManagement';
import { RestaurantSettings } from '@/components/RestaurantSettings';

// Mock user context - in real app this would come from Firebase Auth
interface AppUser {
  id: number;
  role: UserRole;
  tenantId: number | null;
  firstName: string;
  lastName: string;
  email: string;
  preferredLanguage: Language;
}

// Translation strings
const translations = {
  en: {
    welcome: 'Welcome to RestaurantOS',
    dashboard: 'Dashboard',
    reservations: 'Reservations',
    customers: 'Customers',
    staff: 'Staff',
    restaurants: 'Restaurants',
    analytics: 'Analytics',
    settings: 'Settings',
    todayReservations: "Today's Reservations",
    upcomingReservations: 'Upcoming Reservations',
    customerManagement: 'Customer Management',
    staffManagement: 'Staff Management',
    restaurantProfile: 'Restaurant Profile',
    bookingWidget: 'Booking Widget',
    newReservation: 'New Reservation',
    viewAll: 'View All',
    pending: 'Pending',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
    noShow: 'No Show',
    party: 'Party',
    time: 'Time',
    status: 'Status',
    customer: 'Customer',
    contact: 'Contact',
    specialRequests: 'Special Requests',
    totalReservations: 'Total Reservations',
    vipCustomers: 'VIP Customers',
    activeStaff: 'Active Staff',
    restaurantName: 'Restaurant Name',
    description: 'Description',
    address: 'Address',
    city: 'City',
    country: 'Country',
    timezone: 'Timezone',
    phone: 'Phone',
    email: 'Email',
    openingHours: 'Opening Hours',
    bookingPolicies: 'Booking Policies',
    maxPartySize: 'Max Party Size',
    advanceBookingDays: 'Advance Booking Days',
    bookingWindowHours: 'Booking Window Hours'
  },
  it: {
    welcome: 'Benvenuti in RestaurantOS',
    dashboard: 'Cruscotto',
    reservations: 'Prenotazioni',
    customers: 'Clienti',
    staff: 'Personale',
    restaurants: 'Ristoranti',
    analytics: 'Analitiche',
    settings: 'Impostazioni',
    todayReservations: 'Prenotazioni di Oggi',
    upcomingReservations: 'Prossime Prenotazioni',
    customerManagement: 'Gestione Clienti',
    staffManagement: 'Gestione Personale',
    restaurantProfile: 'Profilo Ristorante',
    bookingWidget: 'Widget Prenotazioni',
    newReservation: 'Nuova Prenotazione',
    viewAll: 'Vedi Tutto',
    pending: 'In Attesa',
    confirmed: 'Confermata',
    cancelled: 'Cancellata',
    completed: 'Completata',
    noShow: 'Non Presentato',
    party: 'Gruppo',
    time: 'Ora',
    status: 'Stato',
    customer: 'Cliente',
    contact: 'Contatto',
    specialRequests: 'Richieste Speciali',
    totalReservations: 'Prenotazioni Totali',
    vipCustomers: 'Clienti VIP',
    activeStaff: 'Personale Attivo',
    restaurantName: 'Nome Ristorante',
    description: 'Descrizione',
    address: 'Indirizzo',
    city: 'Città',
    country: 'Paese',
    timezone: 'Fuso Orario',
    phone: 'Telefono',
    email: 'Email',
    openingHours: 'Orari di Apertura',
    bookingPolicies: 'Politiche di Prenotazione',
    maxPartySize: 'Dimensione Massima Gruppo',
    advanceBookingDays: 'Giorni Prenotazione Anticipata',
    bookingWindowHours: 'Ore Finestra Prenotazione'
  }
} as const;

// Mock current user - replace with real Firebase Auth integration
const mockUser: AppUser = {
  id: 1,
  role: 'restaurant_owner',
  tenantId: 1,
  firstName: 'Marco',
  lastName: 'Rossi',
  email: 'marco@pizzaroma.com',
  preferredLanguage: 'en'
};

function App() {
  const [currentUser] = useState<AppUser>(mockUser);
  const [language, setLanguage] = useState<Language>(currentUser.preferredLanguage);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');

  const t = translations[language];

  const loadData = useCallback(async () => {
    if (!currentUser.tenantId && currentUser.role !== 'admin') return;
    
    setIsLoading(true);
    try {
      // Load reservations
      if (currentUser.tenantId) {
        const reservationsData = await trpc.getReservations.query({
          tenant_id: currentUser.tenantId,
          page: 1,
          limit: 20
        });
        setReservations(reservationsData);

        // Load customer profiles
        const customersData = await trpc.getCustomerProfiles.query({
          tenantId: currentUser.tenantId,
          pagination: { page: 1, limit: 20 }
        });
        setCustomers(customersData);

        // Load staff members
        const staffData = await trpc.getStaffMembers.query({
          tenantId: currentUser.tenantId
        });
        setStaff(staffData);
      }

      // Load restaurants (admin sees all, others see their own)
      const restaurantsData = await trpc.getRestaurants.query({
        page: 1,
        limit: 20
      });
      setRestaurants(restaurantsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser.tenantId, currentUser.role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getStatusBadge = (status: string) => {
    const statusColors = {
      pending: 'bg-yellow-500',
      confirmed: 'bg-green-500',
      cancelled: 'bg-red-500',
      completed: 'bg-blue-500',
      no_show: 'bg-gray-500'
    };
    return (
      <Badge className={`${statusColors[status as keyof typeof statusColors]} text-white`}>
        {t[status as keyof typeof t] || status}
      </Badge>
    );
  };

  const DashboardOverview = () => {
    const today = new Date().toISOString().split('T')[0];
    const todayReservations = reservations.filter(r => 
      r.reservation_date.toISOString().split('T')[0] === today
    );
    const vipCustomers = customers.filter(c => c.vip_status);
    const activeStaffCount = staff.filter(s => s.is_active).length;

    return (
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t.todayReservations}</CardTitle>
              <Calendar className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-700">{todayReservations.length}</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t.totalReservations}</CardTitle>
              <Users className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-700">{reservations.length}</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t.vipCustomers}</CardTitle>
              <Users className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-700">{vipCustomers.length}</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t.activeStaff}</CardTitle>
              <UserPlus className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-700">{activeStaffCount}</div>
            </CardContent>
          </Card>
        </div>

        {/* Today's Reservations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              {t.todayReservations}
            </CardTitle>
            <CardDescription>
              Reservations scheduled for today
            </CardDescription>
          </CardHeader>
          <CardContent>
            {todayReservations.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No reservations for today</p>
            ) : (
              <div className="space-y-3">
                {todayReservations.slice(0, 5).map((reservation: Reservation) => (
                  <div key={reservation.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <div>
                        <p className="font-medium">{reservation.customer_name}</p>
                        <p className="text-sm text-gray-600">
                          {reservation.reservation_time} • {reservation.party_size} {t.party}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(reservation.status)}
                    </div>
                  </div>
                ))}
                {todayReservations.length > 5 && (
                  <Button 
                    variant="outline" 
                    className="w-full mt-3"
                    onClick={() => setActiveTab('reservations')}
                  >
                    {t.viewAll} ({todayReservations.length})
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  const ReservationsView = () => (
    <ReservationManager 
      tenantId={currentUser.tenantId!}
      language={language}
      userRole={currentUser.role as 'restaurant_owner' | 'staff'}
      userId={currentUser.id}
    />
  );

  const CustomersView = () => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t.customerManagement}</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {customers.map((customer: CustomerProfile) => (
          <Card key={customer.id} className={customer.vip_status ? 'border-yellow-300 bg-yellow-50' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Customer #{customer.id}</span>
                {customer.vip_status && (
                  <Badge className="bg-yellow-500 text-white">VIP</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p><strong>Total Reservations:</strong> {customer.total_reservations}</p>
                <p><strong>No Shows:</strong> {customer.no_show_count}</p>
                {customer.notes && (
                  <div>
                    <strong>Notes:</strong>
                    <p className="text-sm text-gray-600 mt-1">{customer.notes}</p>
                  </div>
                )}
                {customer.preferences && (
                  <div>
                    <strong>Preferences:</strong>
                    <div className="text-sm text-gray-600 mt-1">
                      {Object.entries(customer.preferences).map(([key, value]) => (
                        <p key={key}>{key}: {value}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const StaffView = () => (
    <StaffManagement 
      tenantId={currentUser.tenantId!}
      language={language}
    />
  );

  const RestaurantView = () => {
    const restaurant = restaurants.find(r => r.id === currentUser.tenantId);
    
    if (!restaurant) {
      return (
        <Alert>
          <AlertDescription>
            Restaurant profile not found. Please contact support.
          </AlertDescription>
        </Alert>
      );
    }

    return (
      <RestaurantSettings 
        restaurant={restaurant}
        language={language}
        onUpdate={(updatedRestaurant) => {
          setRestaurants(prev => prev.map(r => 
            r.id === updatedRestaurant.id ? updatedRestaurant : r
          ));
        }}
      />
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Calendar className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-900">RestaurantOS</h1>
            </div>
            
            <div className="flex items-center gap-4">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm"
              >
                <option value="en">🇺🇸 English</option>
                <option value="it">🇮🇹 Italiano</option>
              </select>
              
              <div className="text-right">
                <p className="text-sm font-medium text-gray-900">
                  {currentUser.firstName} {currentUser.lastName}
                </p>
                <p className="text-xs text-gray-600 capitalize">
                  {currentUser.role.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            {t.welcome}, {currentUser.firstName}! 👋
          </h2>
          <p className="text-gray-600">
            Manage your restaurant reservations and operations
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              {t.dashboard}
            </TabsTrigger>
            <TabsTrigger value="reservations" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {t.reservations}
            </TabsTrigger>
            <TabsTrigger value="booking" className="flex items-center gap-2">
              <CalendarCheck className="h-4 w-4" />
              {t.bookingWidget}
            </TabsTrigger>
            <TabsTrigger value="customers" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {t.customers}
            </TabsTrigger>
            <TabsTrigger value="staff" className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              {t.staff}
            </TabsTrigger>
            <TabsTrigger value="restaurant" className="flex items-center gap-2">
              <ChefHat className="h-4 w-4" />
              Restaurant
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              {t.analytics}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <DashboardOverview />
          </TabsContent>

          <TabsContent value="reservations">
            <ReservationsView />
          </TabsContent>

          <TabsContent value="booking">
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2">{t.bookingWidget}</h2>
                <p className="text-gray-600 mb-6">
                  Preview of the customer-facing booking widget
                </p>
              </div>
              <div className="flex justify-center">
                <BookingWidget 
                  tenantId={currentUser.tenantId!}
                  language={language}
                  onBookingComplete={(code) => {
                    console.log('Booking completed with code:', code);
                    // Optionally refresh reservations or show success message
                  }}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="customers">
            <CustomersView />
          </TabsContent>

          <TabsContent value="staff">
            <StaffView />
          </TabsContent>

          <TabsContent value="restaurant">
            <RestaurantView />
          </TabsContent>

          <TabsContent value="analytics">
            <AnalyticsDashboard 
              tenantId={currentUser.tenantId!}
              language={language}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Loading overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 flex items-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span>Loading...</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;