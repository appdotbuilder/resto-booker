import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Calendar, 
  Clock, 
  DollarSign, 
  Star,
  AlertCircle,
  Download,
  Filter
} from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Reservation, CustomerProfile, Language } from '../../../server/src/schema';

interface AnalyticsDashboardProps {
  tenantId: number;
  language?: Language;
}

interface AnalyticsData {
  totalReservations: number;
  totalCustomers: number;
  averagePartySize: number;
  noShowRate: number;
  popularTimeSlots: { time: string; count: number }[];
  reservationsByStatus: { status: string; count: number; percentage: number }[];
  monthlyTrends: { month: string; reservations: number; customers: number }[];
  topCustomers: { name: string; reservations: number; isVip: boolean }[];
  peakDays: { day: string; count: number }[];
}

const translations = {
  en: {
    analyticsOverview: 'Analytics Overview',
    reservationTrends: 'Reservation Trends',
    customerInsights: 'Customer Insights',
    performanceMetrics: 'Performance Metrics',
    totalReservations: 'Total Reservations',
    totalCustomers: 'Total Customers',
    averagePartySize: 'Avg Party Size',
    noShowRate: 'No-Show Rate',
    popularTimeSlots: 'Popular Time Slots',
    reservationStatus: 'Reservation Status',
    monthlyTrends: 'Monthly Trends',
    topCustomers: 'Top Customers',
    peakDays: 'Peak Days',
    thisMonth: 'This Month',
    lastMonth: 'Last Month',
    last3Months: 'Last 3 Months',
    last6Months: 'Last 6 Months',
    thisYear: 'This Year',
    exportReport: 'Export Report',
    filterPeriod: 'Filter Period',
    people: 'people',
    reservations: 'reservations',
    customers: 'customers',
    confirmed: 'Confirmed',
    pending: 'Pending',
    cancelled: 'Cancelled',
    completed: 'Completed',
    noShow: 'No Show',
    vipCustomer: 'VIP Customer',
    loading: 'Loading analytics...',
    error: 'Failed to load analytics data',
    noData: 'No data available for the selected period',
    increase: 'increase',
    decrease: 'decrease',
    compared: 'compared to previous period',
    monday: 'Monday',
    tuesday: 'Tuesday',
    wednesday: 'Wednesday',
    thursday: 'Thursday',
    friday: 'Friday',
    saturday: 'Saturday',
    sunday: 'Sunday'
  },
  it: {
    analyticsOverview: 'Panoramica Analisi',
    reservationTrends: 'Tendenze Prenotazioni',
    customerInsights: 'Approfondimenti Clienti',
    performanceMetrics: 'Metriche Prestazioni',
    totalReservations: 'Prenotazioni Totali',
    totalCustomers: 'Clienti Totali',
    averagePartySize: 'Dimensione Media Gruppo',
    noShowRate: 'Tasso Non Presentati',
    popularTimeSlots: 'Orari Popolari',
    reservationStatus: 'Stato Prenotazioni',
    monthlyTrends: 'Tendenze Mensili',
    topCustomers: 'Migliori Clienti',
    peakDays: 'Giorni di Picco',
    thisMonth: 'Questo Mese',
    lastMonth: 'Mese Scorso',
    last3Months: 'Ultimi 3 Mesi',
    last6Months: 'Ultimi 6 Mesi',
    thisYear: 'Quest\'Anno',
    exportReport: 'Esporta Report',
    filterPeriod: 'Periodo Filtro',
    people: 'persone',
    reservations: 'prenotazioni',
    customers: 'clienti',
    confirmed: 'Confermata',
    pending: 'In Attesa',
    cancelled: 'Cancellata',
    completed: 'Completata',
    noShow: 'Non Presentato',
    vipCustomer: 'Cliente VIP',
    loading: 'Caricamento analisi...',
    error: 'Errore nel caricare i dati analitici',
    noData: 'Nessun dato disponibile per il periodo selezionato',
    increase: 'aumento',
    decrease: 'diminuzione',
    compared: 'rispetto al periodo precedente',
    monday: 'Lunedì',
    tuesday: 'Martedì',
    wednesday: 'Mercoledì',
    thursday: 'Giovedì',
    friday: 'Venerdì',
    saturday: 'Sabato',
    sunday: 'Domenica'
  }
};

export function AnalyticsDashboard({ tenantId, language = 'en' }: AnalyticsDashboardProps) {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [period, setPeriod] = useState<'month' | 'last_month' | '3months' | '6months' | 'year'>('month');

  const t = translations[language];

  const loadAnalyticsData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    
    try {
      // Load reservations and customers for analytics
      const reservations = await trpc.getReservations.query({
        tenant_id: tenantId,
        page: 1,
        limit: 1000
      });

      const customers = await trpc.getCustomerProfiles.query({
        tenantId: tenantId,
        pagination: { page: 1, limit: 1000 }
      });

      // Process analytics data
      const analytics = processAnalyticsData(reservations, customers, period);
      setAnalyticsData(analytics);
    } catch (err) {
      console.error('Failed to load analytics:', err);
      setError(t.error);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, period, t.error]);

  const processAnalyticsData = (reservations: Reservation[], customers: CustomerProfile[], periodFilter: string): AnalyticsData => {
    // Filter data based on selected period
    const now = new Date();
    let startDate = new Date();
    
    switch (periodFilter) {
      case 'month':
        startDate.setMonth(now.getMonth());
        startDate.setDate(1);
        break;
      case 'last_month':
        startDate.setMonth(now.getMonth() - 1);
        startDate.setDate(1);
        break;
      case '3months':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case '6months':
        startDate.setMonth(now.getMonth() - 6);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear());
        startDate.setMonth(0, 1);
        break;
    }

    const filteredReservations = reservations.filter(r => r.reservation_date >= startDate);

    // Calculate basic metrics
    const totalReservations = filteredReservations.length;
    const totalCustomers = customers.length;
    const totalPartySize = filteredReservations.reduce((sum, r) => sum + r.party_size, 0);
    const averagePartySize = totalReservations > 0 ? Math.round((totalPartySize / totalReservations) * 10) / 10 : 0;
    
    const noShows = filteredReservations.filter(r => r.status === 'no_show').length;
    const noShowRate = totalReservations > 0 ? Math.round((noShows / totalReservations) * 100) : 0;

    // Popular time slots
    const timeSlotCounts: { [key: string]: number } = {};
    filteredReservations.forEach(r => {
      timeSlotCounts[r.reservation_time] = (timeSlotCounts[r.reservation_time] || 0) + 1;
    });
    const popularTimeSlots = Object.entries(timeSlotCounts)
      .map(([time, count]) => ({ time, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Reservations by status
    const statusCounts: { [key: string]: number } = {};
    filteredReservations.forEach(r => {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    });
    const reservationsByStatus = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
      percentage: Math.round((count / totalReservations) * 100) || 0
    }));

    // Monthly trends (last 6 months)
    const monthlyTrends = [];
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const monthReservations = reservations.filter(r => 
        r.reservation_date >= monthStart && r.reservation_date <= monthEnd
      ).length;
      
      monthlyTrends.push({
        month: monthStart.toLocaleDateString(language, { month: 'short', year: 'numeric' }),
        reservations: monthReservations,
        customers: Math.floor(monthReservations * 0.7) // Estimated unique customers
      });
    }

    // Top customers
    const customerReservationCounts: { [key: number]: number } = {};
    filteredReservations.forEach(r => {
      customerReservationCounts[r.customer_id] = (customerReservationCounts[r.customer_id] || 0) + 1;
    });
    
    const topCustomers = customers
      .map(c => ({
        name: `Customer #${c.id}`, // In real app, get from user data
        reservations: customerReservationCounts[c.user_id] || 0,
        isVip: c.vip_status
      }))
      .filter(c => c.reservations > 0)
      .sort((a, b) => b.reservations - a.reservations)
      .slice(0, 10);

    // Peak days
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];
    filteredReservations.forEach(r => {
      const dayIndex = r.reservation_date.getDay();
      dayCounts[dayIndex]++;
    });
    
    const peakDays = dayNames
      .map((day, index) => ({ day: t[day as keyof typeof t] || day, count: dayCounts[index] }))
      .sort((a, b) => b.count - a.count);

    return {
      totalReservations,
      totalCustomers,
      averagePartySize,
      noShowRate,
      popularTimeSlots,
      reservationsByStatus,
      monthlyTrends,
      topCustomers,
      peakDays
    };
  };

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  const getStatusColor = (status: string) => {
    const colors = {
      confirmed: 'bg-green-500',
      pending: 'bg-yellow-500',
      cancelled: 'bg-red-500',
      completed: 'bg-blue-500',
      no_show: 'bg-gray-500'
    };
    return colors[status as keyof typeof colors] || 'bg-gray-400';
  };

  const MetricCard = ({ title, value, subtitle, icon: Icon, trend }: {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: any;
    trend?: { value: number; isPositive: boolean };
  }) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        {trend && (
          <div className={`flex items-center text-xs ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {trend.isPositive ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
            {Math.abs(trend.value)}% {trend.isPositive ? t.increase : t.decrease}
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">{t.analyticsOverview}</h2>
        <div className="flex gap-2">
          <Select value={period} onValueChange={(value) => setPeriod(value as any)}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">{t.thisMonth}</SelectItem>
              <SelectItem value="last_month">{t.lastMonth}</SelectItem>
              <SelectItem value="3months">{t.last3Months}</SelectItem>
              <SelectItem value="6months">{t.last6Months}</SelectItem>
              <SelectItem value="year">{t.thisYear}</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            {t.exportReport}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2">{t.loading}</span>
        </div>
      ) : !analyticsData ? (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{t.noData}</AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title={t.totalReservations}
              value={analyticsData.totalReservations}
              icon={Calendar}
              trend={{ value: 12, isPositive: true }}
            />
            <MetricCard
              title={t.totalCustomers}
              value={analyticsData.totalCustomers}
              icon={Users}
              trend={{ value: 8, isPositive: true }}
            />
            <MetricCard
              title={t.averagePartySize}
              value={`${analyticsData.averagePartySize} ${t.people}`}
              icon={Users}
            />
            <MetricCard
              title={t.noShowRate}
              value={`${analyticsData.noShowRate}%`}
              icon={AlertCircle}
              trend={{ value: 3, isPositive: false }}
            />
          </div>

          {/* Charts and Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Popular Time Slots */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  {t.popularTimeSlots}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.popularTimeSlots.map((slot, index) => (
                    <div key={slot.time} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">{index + 1}</Badge>
                        <span className="font-medium">{slot.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ 
                              width: `${(slot.count / analyticsData.popularTimeSlots[0].count) * 100}%` 
                            }}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600">{slot.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Reservation Status */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  {t.reservationStatus}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.reservationsByStatus.map((statusData) => (
                    <div key={statusData.status} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge className={`${getStatusColor(statusData.status)} text-white`}>
                          {t[statusData.status as keyof typeof t] || statusData.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-gray-200 rounded-full h-2">
                          <div 
                            className={`${getStatusColor(statusData.status)} h-2 rounded-full`}
                            style={{ width: `${statusData.percentage}%` }}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600 min-w-[3rem] text-right">
                          {statusData.count} ({statusData.percentage}%)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Top Customers */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Star className="h-5 w-5" />
                  {t.topCustomers}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.topCustomers.slice(0, 5).map((customer, index) => (
                    <div key={customer.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">{index + 1}</Badge>
                        <div>
                          <p className="font-medium">{customer.name}</p>
                          {customer.isVip && (
                            <Badge className="bg-yellow-500 text-white text-xs">
                              {t.vipCustomer}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <span className="text-sm text-gray-600">
                        {customer.reservations} {t.reservations}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Peak Days */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  {t.peakDays}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.peakDays.map((dayData, index) => (
                    <div key={dayData.day} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">{index + 1}</Badge>
                        <span className="font-medium">{dayData.day}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-purple-600 h-2 rounded-full" 
                            style={{ 
                              width: `${(dayData.count / analyticsData.peakDays[0].count) * 100}%` 
                            }}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600">{dayData.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Monthly Trends */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                {t.monthlyTrends}
              </CardTitle>
              <CardDescription>Reservation and customer trends over the last 6 months</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analyticsData.monthlyTrends.map((monthData) => (
                  <div key={monthData.month} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{monthData.month}</p>
                      <p className="text-sm text-gray-600">
                        {monthData.reservations} {t.reservations} • {monthData.customers} {t.customers}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant="outline">{monthData.reservations}</Badge>
                      <Badge variant="secondary">{monthData.customers}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}