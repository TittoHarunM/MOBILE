import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  SafeAreaView,
  StatusBar,
  Alert,
  ActivityIndicator,
  FlatList,
  Dimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Home,
  Search,
  Receipt,
  User,
  Bell,
  ArrowLeft,
  Calendar,
  MapPin,
  Ticket,
  ChevronRight,
  Bookmark,
  HelpCircle,
  ShieldAlert
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

export default function App() {
  // --- Navigation & State ---
  const [currentScreen, setCurrentScreen] = useState('HOME');
  const [screenStack, setScreenStack] = useState([]);
  
  const [apiBaseUrl, setApiBaseUrl] = useState('http://192.168.1.17:3000');
  const [isUrlConfigured, setIsUrlConfigured] = useState(true);
  
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [events, setEvents] = useState([]);
  
  // Detail screen state
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [ticketQty, setTicketQty] = useState(4);
  
  // History state
  const [history, setHistory] = useState([]);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Auth forms state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);

  // Load configuration and credentials
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const savedUrl = await AsyncStorage.getItem('apiBaseUrl');
        if (savedUrl) setApiBaseUrl(savedUrl);

        const savedToken = await AsyncStorage.getItem('token');
        const savedUser = await AsyncStorage.getItem('user');
        
        if (savedToken && savedUser) {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
        }
      } catch (e) {
        console.error('Failed to load storage details', e);
      }
    };
    loadSavedData();
  }, []);

  // Fetch events when apiBaseUrl is set
  useEffect(() => {
    if (apiBaseUrl) {
      fetchEvents();
    }
  }, [apiBaseUrl]);

  // Navigate helper with simple screen stacking
  const navigateTo = (screen, pushToStack = true) => {
    if (pushToStack) {
      setScreenStack(prev => [...prev, currentScreen]);
    }
    
    // Auth guards
    const restrictedScreens = ['HISTORY', 'PROFILE'];
    if (restrictedScreens.includes(screen) && !token) {
      Alert.alert('Login Required', 'Please log in to access this page.');
      setCurrentScreen('LOGIN');
      return;
    }

    setCurrentScreen(screen);

    // Initializers
    if (screen === 'HOME') {
      fetchEvents();
    } else if (screen === 'HISTORY') {
      fetchHistory();
    } else if (screen === 'PROFILE') {
      fetchProfile();
    }
  };

  const goBack = () => {
    if (screenStack.length > 0) {
      const prevScreen = screenStack[screenStack.length - 1];
      setScreenStack(prev => prev.slice(0, -1));
      setCurrentScreen(prevScreen);
    } else {
      setCurrentScreen('HOME');
    }
  };

  // --- API Methods ---

  const getHeaders = () => {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  const fetchEvents = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/api/events`);
      if (!response.ok) throw new Error('Could not retrieve events list');
      const data = await response.json();
      setEvents(data);
      setSearchResults(data); // Pre-fill search with all events
    } catch (e) {
      console.warn('API error, using cached mock data if available', e);
    }
  };

  const fetchHistory = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/tickets/history`, {
        headers: getHeaders()
      });
      if (!response.ok) throw new Error('Could not fetch ticket history');
      const data = await response.json();
      setHistory(data.reverse()); // Latest first
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProfile = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${apiBaseUrl}/api/profile`, {
        headers: getHeaders()
      });
      if (response.ok) {
        const data = await response.json();
        setUser(data);
        await AsyncStorage.setItem('user', JSON.stringify(data));
      }
    } catch (e) {
      console.log('Profile fetch error', e);
    }
  };

  const handleLogin = async () => {
    if (!loginUsername || !loginPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Login failed');

      setToken(data.token);
      setUser(data.user);
      
      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('user', JSON.stringify(data.user));
      await AsyncStorage.setItem('apiBaseUrl', apiBaseUrl);

      Alert.alert('Success', 'Welcome back!');
      setLoginUsername('');
      setLoginPassword('');
      navigateTo('HOME', false);
    } catch (e) {
      Alert.alert('Login Error', e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!regUsername || !regEmail || !regPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regUsername,
          email: regEmail,
          password: regPassword,
          name: regUsername
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Registration failed');

      Alert.alert('Success', 'Sign up successful! Please log in.');
      setRegUsername('');
      setRegEmail('');
      setRegPassword('');
      navigateTo('LOGIN');
    } catch (e) {
      Alert.alert('Registration Error', e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setToken(null);
    setUser(null);
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    Alert.alert('Logged Out', 'You have been logged out.');
    navigateTo('LOGIN', false);
  };

  const buyTicket = async () => {
    if (!token) {
      Alert.alert('Auth Required', 'Please log in to purchase tickets.');
      navigateTo('LOGIN');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/tickets/buy`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          eventId: selectedEvent.id,
          categoryId: selectedCategoryId,
          quantity: ticketQty
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to complete order');

      Alert.alert('Booking Success', 'Your ticket has been booked and paid.');
      navigateTo('HISTORY', false);
    } catch (e) {
      Alert.alert('Booking Failure', e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchQuery(text);
    if (!text.trim()) {
      setSearchResults(events);
      return;
    }
    const filtered = events.filter(e => 
      e.title.toLowerCase().includes(text.toLowerCase()) ||
      e.location.toLowerCase().includes(text.toLowerCase())
    );
    setSearchResults(filtered);
  };

  // Helper to prefix server URLs for images
  const resolveImage = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return { uri: imagePath };
    return { uri: `${apiBaseUrl}${imagePath}` };
  };

  // --- Render Sub-components / Mockup Screens ---

  const renderHeader = () => {
    return (
      <View class={styles.header} style={styles.header}>
        <Text style={styles.headerLogo}>Ticke<Text style={styles.headerLogoYellow}>Ting</Text></Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerBtn} onPress={() => Alert.alert('Notifications', 'No new alerts.')}>
            <Bell size={20} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.avatarWrapper} onPress={() => navigateTo('PROFILE')}>
            <Image 
              source={user && user.avatar ? resolveImage(user.avatar) : require('./assets/favicon.png')} 
              style={styles.avatarImg}
              defaultSource={require('./assets/favicon.png')}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderBottomNav = () => {
    const navItems = [
      { id: 'HOME', label: 'Home', icon: Home },
      { id: 'SEARCH', label: 'Search', icon: Search },
      { id: 'HISTORY', label: 'History', icon: Receipt },
      { id: 'PROFILE', label: 'Profile', icon: User },
    ];

    return (
      <View style={styles.bottomNav}>
        {navItems.map(item => {
          const IconComponent = item.icon;
          const isActive = currentScreen === item.id;
          return (
            <TouchableOpacity 
              key={item.id} 
              style={styles.navItem} 
              onPress={() => navigateTo(item.id, false)}
            >
              <IconComponent size={20} color={isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.45)'} />
              <Text style={[styles.navText, isActive && styles.navTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // 1. Login Screen
  const renderLoginScreen = () => {
    return (
      <View style={styles.authContainer}>
        <View style={styles.apiConfigBox}>
          <Text style={styles.apiConfigTitle}>Server API IP Config:</Text>
          <TextInput 
            style={styles.apiInput}
            value={apiBaseUrl}
            onChangeText={(text) => {
              setApiBaseUrl(text);
              AsyncStorage.setItem('apiBaseUrl', text);
            }}
            placeholder="http://192.168.1.17:3000"
            placeholderTextColor="#888"
          />
        </View>

        <View style={styles.brandWrapper}>
          <Text style={styles.brandLogo}>Ticke<Text style={styles.yellowText}>Ting</Text></Text>
        </View>

        <View style={styles.formWrapper}>
          <Text style={styles.inputLabel}>Username</Text>
          <TextInput 
            style={styles.formInput} 
            placeholder="Username" 
            placeholderTextColor="#9ca3af"
            value={loginUsername}
            onChangeText={setLoginUsername}
            autoCapitalize="none"
          />

          <Text style={styles.inputLabel}>Password</Text>
          <TextInput 
            style={styles.formInput} 
            placeholder="Password" 
            placeholderTextColor="#9ca3af"
            secureTextEntry
            value={loginPassword}
            onChangeText={setLoginPassword}
            autoCapitalize="none"
          />

          <TouchableOpacity style={styles.btnPrimary} onPress={handleLogin} disabled={isLoading}>
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Login</Text>}
          </TouchableOpacity>

          <View style={styles.authFooter}>
            <Text style={styles.footerText}>You don't have account? </Text>
            <TouchableOpacity onPress={() => navigateTo('REGISTER')}>
              <Text style={styles.footerLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // 2. Register Screen
  const renderRegisterScreen = () => {
    return (
      <View style={styles.authContainer}>
        <TouchableOpacity style={styles.backBtnHeader} onPress={goBack}>
          <ArrowLeft size={24} color="#fff" />
        </TouchableOpacity>

        <View style={styles.brandWrapper}>
          <Text style={styles.brandLogo}>Ticke<Text style={styles.yellowText}>Ting</Text></Text>
        </View>

        <View style={styles.formWrapper}>
          <Text style={styles.inputLabel}>Username</Text>
          <TextInput 
            style={styles.formInput} 
            placeholder="Username" 
            placeholderTextColor="#9ca3af"
            value={regUsername}
            onChangeText={setRegUsername}
            autoCapitalize="none"
          />

          <Text style={styles.inputLabel}>Email</Text>
          <TextInput 
            style={styles.formInput} 
            placeholder="Email" 
            placeholderTextColor="#9ca3af"
            value={regEmail}
            onChangeText={setRegEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.inputLabel}>Password</Text>
          <TextInput 
            style={styles.formInput} 
            placeholder="Password" 
            placeholderTextColor="#9ca3af"
            secureTextEntry
            value={regPassword}
            onChangeText={setRegPassword}
            autoCapitalize="none"
          />

          <TouchableOpacity style={styles.btnPrimary} onPress={handleRegister} disabled={isLoading}>
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign up</Text>}
          </TouchableOpacity>

          <View style={styles.authFooter}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigateTo('LOGIN')}>
              <Text style={styles.footerLink}>Log In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // 3. Home Screen
  const renderHomeScreen = () => {
    return (
      <View style={styles.screenWrapper}>
        {renderHeader()}
        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Banner Banner */}
          <View style={styles.heroBanner}>
            <Image 
              source={resolveImage('/images/concert_banner.jpg')} 
              style={styles.heroImg} 
              resizeMode="cover"
            />
          </View>

          <Text style={styles.sectionTitle}>Upcoming Concerts</Text>

          <View style={styles.eventsContainer}>
            {events.length === 0 ? (
              <Text style={styles.emptyText}>No concerts found. Check connection or start local server.</Text>
            ) : (
              events.map(event => (
                <TouchableOpacity 
                  key={event.id} 
                  style={styles.eventCard} 
                  onPress={() => {
                    setSelectedEvent(event);
                    setSelectedCategoryId(event.categories[0].id);
                    setTicketQty(4); // Default to 4 per mockup
                    navigateTo('DETAIL');
                  }}
                >
                  <Image source={resolveImage(event.image)} style={styles.cardImage} resizeMode="cover" />
                  <View style={styles.cardBody}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.cardTitle}>{event.title}</Text>
                      <View style={styles.upcomingBadge}>
                        <Text style={styles.upcomingBadgeText}>{event.status}</Text>
                      </View>
                    </View>
                    <View style={styles.cardInfoRow}>
                      <View style={styles.infoLine}>
                        <Calendar size={12} color="#6b7280" />
                        <Text style={styles.infoText}>{event.date}</Text>
                      </View>
                      <View style={styles.infoLine}>
                        <MapPin size={12} color="#6b7280" />
                        <Text style={styles.infoText}>{event.location}</Text>
                      </View>
                    </View>
                    <TouchableOpacity 
                      style={styles.cardBuyBtn}
                      onPress={() => {
                        setSelectedEvent(event);
                        setSelectedCategoryId(event.categories[0].id);
                        setTicketQty(4);
                        navigateTo('DETAIL');
                      }}
                    >
                      <Text style={styles.cardBuyText}>Buy Ticket</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    );
  };

  // 4. Search Screen
  const renderSearchScreen = () => {
    return (
      <View style={styles.screenWrapper}>
        <View style={styles.searchHeader}>
          <TextInput 
            style={styles.searchInput}
            placeholder="Search..."
            placeholderTextColor="#9ca3af"
            value={searchQuery}
            onChangeText={handleSearch}
          />
          <View style={styles.searchIconBtn}>
            <Search size={18} color="#fff" />
          </View>
        </View>

        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {searchResults.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Search size={40} color="#9ca3af" style={{ opacity: 0.5, marginBottom: 12 }} />
              <Text style={styles.emptyStateText}>No results match your search query.</Text>
            </View>
          ) : (
            <View style={styles.eventsContainerSearch}>
              {searchResults.map(event => (
                <TouchableOpacity 
                  key={event.id} 
                  style={styles.eventCard}
                  onPress={() => {
                    setSelectedEvent(event);
                    setSelectedCategoryId(event.categories[0].id);
                    setTicketQty(4);
                    navigateTo('DETAIL');
                  }}
                >
                  <Image source={resolveImage(event.image)} style={styles.cardImage} resizeMode="cover" />
                  <View style={styles.cardBody}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.cardTitle}>{event.title}</Text>
                      <View style={styles.upcomingBadge}>
                        <Text style={styles.upcomingBadgeText}>{event.status}</Text>
                      </View>
                    </View>
                    <View style={styles.cardInfoRow}>
                      <View style={styles.infoLine}>
                        <Calendar size={12} color="#6b7280" />
                        <Text style={styles.infoText}>{event.date}</Text>
                      </View>
                      <View style={styles.infoLine}>
                        <MapPin size={12} color="#6b7280" />
                        <Text style={styles.infoText}>{event.location}</Text>
                      </View>
                    </View>
                    <TouchableOpacity 
                      style={styles.cardBuyBtn}
                      onPress={() => {
                        setSelectedEvent(event);
                        setSelectedCategoryId(event.categories[0].id);
                        setTicketQty(4);
                        navigateTo('DETAIL');
                      }}
                    >
                      <Text style={styles.cardBuyText}>Buy Ticket</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
        {renderBottomNav()}
      </View>
    );
  };

  // 5. Detail/Order Screen
  const renderDetailScreen = () => {
    if (!selectedEvent) return null;

    return (
      <View style={styles.screenWrapper}>
        <View style={styles.detailHeader}>
          <TouchableOpacity style={styles.detailBackBtn} onPress={goBack}>
            <ArrowLeft size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Image source={resolveImage(selectedEvent.image)} style={styles.detailHeroImg} resizeMode="cover" />
          
          <View style={styles.detailBody}>
            <Text style={styles.detailTitle}>{selectedEvent.title}</Text>

            {/* Schedule Info Box */}
            <View style={styles.scheduleCard}>
              <Text style={styles.scheduleHeading}>Schedule</Text>
              <View style={styles.schedLine}>
                <Calendar size={16} color="#6b7280" />
                <Text style={styles.schedText}>{selectedEvent.date}</Text>
              </View>
              <View style={styles.schedLine}>
                <MapPin size={16} color="#6b7280" />
                <Text style={styles.schedText}>{selectedEvent.location}</Text>
              </View>
            </View>

            {/* Categories */}
            <Text style={styles.detailSubheading}>Choose Ticket Category</Text>
            <View style={styles.categoryContainer}>
              {selectedEvent.categories.map(cat => {
                const isSelected = selectedCategoryId === cat.id;
                const formattedPrice = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(cat.price);
                return (
                  <TouchableOpacity 
                    key={cat.id} 
                    style={[styles.categoryCard, isSelected && styles.categoryCardSelected]}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  >
                    <View>
                      <Text style={styles.catName}>{cat.name}</Text>
                      <Text style={styles.catPrice}>{formattedPrice}</Text>
                    </View>
                    <View style={[styles.catRadio, isSelected && styles.catRadioSelected]} />
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Counter Section */}
            <View style={styles.counterCard}>
              <View style={styles.counterControlRow}>
                <TouchableOpacity 
                  style={styles.counterBtn} 
                  onPress={() => { if (ticketQty > 1) setTicketQty(ticketQty - 1); }}
                >
                  <Text style={styles.counterBtnText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.counterVal}>{ticketQty}</Text>
                <TouchableOpacity 
                  style={styles.counterBtn} 
                  onPress={() => {
                    if (ticketQty < 4) {
                      setTicketQty(ticketQty + 1);
                    } else {
                      Alert.alert('Limit reached', 'Maximum 4 tickets per user allowed');
                    }
                  }}
                >
                  <Text style={styles.counterBtnText}>+</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.limitText}>Max. 4 tickets per user</Text>

              <TouchableOpacity style={styles.btnSuccess} onPress={buyTicket} disabled={isLoading}>
                {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Buy Ticket</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  // 6. History Screen
  const renderHistoryScreen = () => {
    return (
      <View style={styles.screenWrapper}>
        {renderHeader()}
        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color="#021f3c" />
          ) : history.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Ticket size={40} color="#9ca3af" style={{ opacity: 0.5, marginBottom: 12 }} />
              <Text style={styles.emptyStateText}>No transaction history found.</Text>
            </View>
          ) : (
            <View style={styles.historyContainer}>
              {history.map(ticket => {
                const formattedPrice = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(ticket.price);
                return (
                  <View key={ticket.id} style={styles.historyCard}>
                    <View style={styles.historyIconBox}>
                      <Ticket size={20} color="#25d341" />
                    </View>
                    <View style={styles.historyDetails}>
                      <Text style={styles.historyTitle}>
                        {selectedEvent && selectedEvent.id === ticket.eventId ? selectedEvent.title : 'Oasis - Concert'}
                      </Text>
                      <Text style={styles.historyMeta}>
                        {ticket.quantity}x {ticket.categoryName} - {formattedPrice} - {ticket.purchaseDate}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
        {renderBottomNav()}
      </View>
    );
  };

  // 7. Profile Screen
  const renderProfileScreen = () => {
    return (
      <View style={styles.screenWrapper}>
        <View style={styles.profileHeader}>
          <View style={styles.profileAvatarBox}>
            <Image 
              source={user && user.avatar ? resolveImage(user.avatar) : require('./assets/favicon.png')} 
              style={styles.profileAvatarImg}
              defaultSource={require('./assets/favicon.png')}
            />
          </View>
          <Text style={styles.profileName}>{user ? user.name : 'Wildan Ahmad Gifari'}</Text>
          <Text style={styles.profileEmail}>{user ? user.email : 'wildan@gmail.com'}</Text>
        </View>

        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.profileMenu}>
            {[
              { label: 'Edit Profile', icon: User },
              { label: 'My Tickets', icon: Ticket, action: () => navigateTo('HISTORY', false) },
              { label: 'Saved Events', icon: Bookmark },
              { label: 'Help & Support', icon: HelpCircle },
              { label: 'Privacy & Policy', icon: ShieldAlert }
            ].map((menu, index) => {
              const Icon = menu.icon;
              return (
                <TouchableOpacity 
                  key={index} 
                  style={styles.menuItem}
                  onPress={menu.action ? menu.action : () => Alert.alert(menu.label, 'Feature coming soon')}
                >
                  <View style={styles.menuLeft}>
                    <Icon size={18} color="#021f3c" />
                    <Text style={styles.menuText}>{menu.label}</Text>
                  </View>
                  <ChevronRight size={16} color="#9ca3af" />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.logoutBtnContainer}>
            <TouchableOpacity style={styles.btnDanger} onPress={handleLogout}>
              <Text style={styles.btnText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    );
  };

  // --- Master Router Switch ---
  const renderScreen = () => {
    switch (currentScreen) {
      case 'LOGIN':
        return renderLoginScreen();
      case 'REGISTER':
        return renderRegisterScreen();
      case 'HOME':
        return renderHomeScreen();
      case 'SEARCH':
        return renderSearchScreen();
      case 'DETAIL':
        return renderDetailScreen();
      case 'HISTORY':
        return renderHistoryScreen();
      case 'PROFILE':
        return renderProfileScreen();
      default:
        return renderHomeScreen();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#021f3c" />
      {renderScreen()}
    </SafeAreaView>
  );
}

// --- Stylesheet Configuration (Pixel Perfect Mockup Mirror) ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#021f3c', // StatusBar backdrop matching header
  },
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f3f5f8', // Light background for mockup screen body
  },
  scrollContent: {
    flex: 1,
  },

  // --- Auth Screens Style ---
  authContainer: {
    flex: 1,
    backgroundColor: '#021f3c',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 50,
    paddingBottom: 60,
  },
  apiConfigBox: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  apiConfigTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  apiInput: {
    color: '#f8b319',
    fontSize: 12,
    padding: 0,
    fontWeight: 'bold',
  },
  backBtnHeader: {
    position: 'absolute',
    top: 40,
    left: 20,
    zIndex: 100,
    padding: 10,
  },
  brandWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandLogo: {
    fontSize: 36,
    fontWeight: '900',
    color: '#ffffff',
  },
  yellowText: {
    color: '#f8b319',
  },
  formWrapper: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6b7280',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 14,
    color: '#1f2937',
    marginBottom: 18,
  },
  authFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#6b7280',
  },
  footerLink: {
    fontSize: 12,
    color: '#f8b319',
    fontWeight: '700',
  },

  // --- Buttons ---
  btnPrimary: {
    backgroundColor: '#021f3c',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnSuccess: {
    backgroundColor: '#25d341',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  btnDanger: {
    backgroundColor: '#ea4335',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },

  // --- App Header ---
  header: {
    height: 60,
    backgroundColor: '#021f3c',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerLogo: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  headerLogoYellow: {
    color: '#f8b319',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBtn: {
    padding: 6,
    marginRight: 12,
  },
  avatarWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#f8b319',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },

  // --- Bottom Navigation ---
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: '#021f3c',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.45)',
    fontWeight: '600',
    marginTop: 4,
  },
  navTextActive: {
    color: '#ffffff',
  },

  // --- Home Screen ---
  heroBanner: {
    height: 160,
    width: '100%',
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#021f3c',
    padding: 16,
    paddingBottom: 8,
  },
  eventsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 84, // Space for nav
  },
  eventsContainerSearch: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 84,
  },
  eventCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardImage: {
    height: 140,
    width: '100%',
  },
  cardBody: {
    padding: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2937',
    flex: 1,
    marginRight: 8,
  },
  upcomingBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  upcomingBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#d97706',
    textTransform: 'uppercase',
  },
  cardInfoRow: {
    marginBottom: 14,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 11,
    color: '#6b7280',
    marginLeft: 6,
  },
  cardBuyBtn: {
    backgroundColor: '#25d341',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignSelf: 'flex-end',
  },
  cardBuyText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },

  // --- Search Screen ---
  searchHeader: {
    height: 60,
    backgroundColor: '#021f3c',
    flexDirection: 'row',
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    height: 40,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 13,
    color: '#1f2937',
  },
  searchIconBtn: {
    width: 40,
    height: 40,
    backgroundColor: '#011426',
    borderRadius: 14,
    marginLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // --- Detail Screen ---
  detailHeader: {
    height: 50,
    backgroundColor: '#021f3c',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  detailBackBtn: {
    padding: 6,
  },
  detailHeroImg: {
    height: 200,
    width: '100%',
  },
  detailBody: {
    padding: 16,
    paddingBottom: 50,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#021f3c',
    marginBottom: 16,
  },
  scheduleCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  scheduleHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: '#021f3c',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  schedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  schedText: {
    fontSize: 12,
    color: '#1f2937',
    marginLeft: 10,
  },
  detailSubheading: {
    fontSize: 11,
    fontWeight: '700',
    color: '#021f3c',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  categoryContainer: {
    marginBottom: 18,
  },
  categoryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryCardSelected: {
    borderColor: '#021f3c',
    backgroundColor: 'rgba(2, 31, 60, 0.03)',
  },
  catName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2937',
  },
  catPrice: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
    marginTop: 2,
  },
  catRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  catRadioSelected: {
    borderColor: '#021f3c',
  },
  counterCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 50,
  },
  counterControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f8b319',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  counterVal: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginHorizontal: 24,
    minWidth: 24,
    textAlign: 'center',
  },
  limitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ea4335',
    marginBottom: 16,
  },

  // --- History Screen ---
  historyContainer: {
    padding: 16,
    paddingBottom: 84,
  },
  historyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  historyIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f0fdf4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  historyDetails: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 2,
  },
  historyMeta: {
    fontSize: 11,
    color: '#6b7280',
  },

  // --- Profile Screen ---
  profileHeader: {
    backgroundColor: '#021f3c',
    paddingTop: 30,
    paddingBottom: 30,
    alignItems: 'center',
  },
  profileAvatarBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#f3f5f8',
    overflow: 'hidden',
    marginBottom: 12,
  },
  profileAvatarImg: {
    width: '100%',
    height: '100%',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  profileMenu: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    margin: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuText: {
    fontSize: 13,
    color: '#1f2937',
    fontWeight: '500',
    marginLeft: 14,
  },
  logoutBtnContainer: {
    paddingHorizontal: 16,
    paddingBottom: 96,
  },

  // --- Generic Empty/Loading State ---
  emptyText: {
    textAlign: 'center',
    color: '#6b7280',
    fontSize: 12,
    marginTop: 40,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
    paddingHorizontal: 24,
  },
  emptyStateText: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
});
