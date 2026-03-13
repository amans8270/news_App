import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, FlatList, Image, Dimensions,
  ActivityIndicator, TouchableOpacity, Linking, SafeAreaView,
  StatusBar, TextInput, ScrollView, KeyboardAvoidingView, Platform
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { GoogleSignin, GoogleSigninButton } from '@react-native-google-signin/google-signin';
import * as SecureStore from 'expo-secure-store';

const { width, height } = Dimensions.get('window');

const API_BASE_URL = "http://localhost:8000/api/v1";

// --- Axios Interceptor for Secure JWT Injection ---
axios.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// --- 1. Main App with Custom Bottom Tabs ---
export default function App() {
  const [currentTab, setCurrentTab] = useState('feed');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // 1. Configure Google Signin with your provided Client ID
    GoogleSignin.configure({
      webClientId: '501615691084-0i8co3j7aivorb580ukoe7j5htp1qpps.apps.googleusercontent.com',
      offlineAccess: false,
    });

    // 2. Check if we already have a token
    checkExistingAuth();
  }, []);

  const checkExistingAuth = async () => {
    try {
      const token = await SecureStore.getItemAsync('access_token');
      if (token) setIsAuthenticated(true);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.idToken;

      if (!idToken) throw new Error("No ID Token received from Google");

      // Send to FastAPI Backend
      const response = await axios.post(`${API_BASE_URL}/auth/google`, {
        token: idToken
      });

      // Save our custom JWT securely
      if (response.data.access_token) {
        await SecureStore.setItemAsync('access_token', response.data.access_token);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error("Google Login failed:", error);
    }
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('access_token');
    await GoogleSignin.signOut().catch(() => { });
    setIsAuthenticated(false);
  };

  if (isInitializing) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#4A90E2" /></View>;
  }

  // Show Login Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <View style={styles.loginContainer}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="planet-outline" size={100} color="#4A90E2" style={{ marginBottom: 30 }} />
        <Text style={styles.loginTitle}>AI News Platform</Text>
        <Text style={styles.loginSubtitle}>The future of concise, unbiased reporting.</Text>

        <GoogleSigninButton
          style={{ width: 250, height: 60, marginTop: 40 }}
          size={GoogleSigninButton.Size.Wide}
          color={GoogleSigninButton.Color.Dark}
          onPress={handleGoogleLogin}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.appContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* Content Area */}
      <View style={styles.contentArea}>
        {currentTab === 'feed' && <NewsFeed />}
        {currentTab === 'upload' && <CitizenUpload />}
        {currentTab === 'profile' && (
          <View style={styles.center}>
            <Text style={{ color: '#fff', fontSize: 24, marginBottom: 20 }}>Your Profile</Text>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Text style={styles.logoutBtnText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('feed')}>
          <Ionicons name={currentTab === 'feed' ? "navigate" : "navigate-outline"} size={26} color={currentTab === 'feed' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'feed' && styles.tabTextActive]}>Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('upload')}>
          <Ionicons name={currentTab === 'upload' ? "add-circle" : "add-circle-outline"} size={26} color={currentTab === 'upload' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'upload' && styles.tabTextActive]}>Post News</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('profile')}>
          <Ionicons name={currentTab === 'profile' ? "person" : "person-outline"} size={26} color={currentTab === 'profile' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'profile' && styles.tabTextActive]}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// --- 2. News Feed Component ---
const NewsFeed = () => {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nextUrl, setNextUrl] = useState(null);

  useEffect(() => { fetchNews(`${API_BASE_URL}/feed`); }, []);

  const fetchNews = async (url) => {
    try {
      const response = await axios.get(url);
      if (response.data) {
        setNews(prev => [...prev, ...response.data]);
        // Pagination logic removed for snippet simplicity, keeping standard behavior
      }
    } catch (err) {
      console.error(err);
      // Fallback data if API fails or rate limits
      setNews([
        {
          id: "1", publisher: { name: "TechCrunch" },
          title: "The Future of Urban Mobility in 2025: Autonomous Systems Take the Lead",
          published_utc: "2024-06-12T14:30:00Z", article_url: "https://techcrunch.com",
          tickers: ["EV", "AI"],
          image_url: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?q=80&w=1000&auto=format&fit=crop",
          description: "As we approach the midpoint of the decade, urban transportation is undergoing a seismic shift. Autonomous shuttle fleets and smart grids are now the backbone of metropolitan transit systems globally."
        },
        {
          id: "2", publisher: { name: "Neural Link Global" },
          title: "First Conscious AI Interface Successfully Deployed in Orbit",
          published_utc: "2024-06-12T15:45:00Z", article_url: "https://wired.com",
          tickers: ["SPACE", "AI"],
          image_url: "https://images.unsplash.com/photo-1620712948343-005690d1ebd3?q=80&w=1000&auto=format&fit=crop",
          description: "In a groundbreaking achievement blurring biology and silicon, the Aethelgard Station has successfully initiated the first bi-directional neural link. The AI interface demonstrated human-level adaptability in managing satellite networks."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (loading && news.length === 0) return (
    <View style={styles.center}><ActivityIndicator size="large" color="#4A90E2" /></View>
  );

  return (
    <FlatList
      data={news}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      pagingEnabled
      onEndReached={() => nextUrl && !loading && fetchNews(`${nextUrl}&apiKey=${API_KEY}`)}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => <NewsCard item={item} />}
    />
  );
};

// --- 3. Individual News Card ---
const NewsCard = ({ item }) => {
  const [lastPress, setLastPress] = useState(0);

  const handlePress = () => {
    const time = new Date().getTime();
    if (time - lastPress < 300 && item.article_url) {
      Linking.openURL(item.article_url).catch(err => console.error("Couldn't load page", err));
    }
    setLastPress(time);
  };

  const formattedDate = new Date(item.published_utc).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <TouchableOpacity activeOpacity={1} onPress={handlePress} style={styles.cardContainer}>
      <Image source={{ uri: item.image_url || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?q=80&w=1000&auto=format&fit=crop' }} style={styles.backgroundImage} resizeMode="cover" />
      <View style={styles.gradientOverlay} />
      <View style={styles.contentContainer}>
        <View style={styles.topHeader}>
          <Text style={styles.sourceText}>{item.publisher?.name || 'News Source'}</Text>
          <Text style={styles.timeText}>{formattedDate}</Text>
        </View>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{(item.tickers && item.tickers.length > 0) ? item.tickers[0] : 'GENERAL'}</Text>
        </View>
        <Text style={styles.headline} numberOfLines={3}>{item.title}</Text>
        <Text style={styles.summary}>{item.description}</Text>
        <View style={styles.actionRow}>
          <Text style={styles.hintText}>Double-tap to read full article</Text>
          <View style={styles.iconGroup}>
            <TouchableOpacity
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={async () => {
                // Axios will automatically inject the JWT!
                try {
                  await axios.post(`${API_BASE_URL}/articles/${item.id}/save`);
                  alert("Article saved to your profile!");
                } catch (e) {
                  // Fallback for mocked UI if actual endpoint fails
                  alert("Save action mocked locally.");
                }
              }}
            >
              <Ionicons name="bookmark-outline" size={24} color="#FFF" />
            </TouchableOpacity>
            <TouchableOpacity style={{ marginLeft: 20 }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="share-social-outline" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

// --- 4. Citizen Journalism Upload Component ---
const CitizenUpload = () => {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.uploadContainer}>
      <ScrollView contentContainerStyle={styles.uploadScroll}>
        <View style={styles.uploadHeader}>
          <Text style={styles.uploadTitle}>Submit News</Text>
          <Text style={styles.uploadSubtitle}>Share on-the-ground updates anonymously or build your reporter reputation.</Text>
        </View>

        <TouchableOpacity style={styles.mediaUploadBox}>
          <Ionicons name="cloud-upload-outline" size={40} color="#4A90E2" />
          <Text style={styles.mediaUploadText}>Tap to upload Photo/Video</Text>
          <Text style={styles.mediaUploadSubText}>High-resolution supported</Text>
        </TouchableOpacity>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Headline</Text>
          <TextInput style={styles.textInput} placeholder="What's happening?" placeholderTextColor="#666" />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Details (Will be AI Summarized)</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Provide context and details..."
            placeholderTextColor="#666"
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Proof Source URL</Text>
          <TextInput style={styles.textInput} placeholder="e.g. twitter.com/post/..." placeholderTextColor="#666" autoCapitalize="none" />
        </View>

        <TouchableOpacity style={styles.submitBtn}>
          <Text style={styles.submitBtnText}>Submit to AI Review</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// --- Styles ---
const styles = StyleSheet.create({
  appContainer: { flex: 1, backgroundColor: '#000' },
  contentArea: { flex: 1 },
  // Tab Bar Styles
  tabBar: {
    flexDirection: 'row',
    height: 60,
    backgroundColor: '#111',
    borderTopWidth: 1,
    borderTopColor: '#222',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: Platform.OS === 'ios' ? 10 : 0,
  },
  tabItem: { alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 10, color: '#888', marginTop: 4 },
  tabTextActive: { color: '#4A90E2' },
  // Feed Styles
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cardContainer: { width: width, height: height - 60, position: 'relative', backgroundColor: '#121212' },
  backgroundImage: { width: '100%', height: '100%', position: 'absolute', opacity: 0.6 },
  gradientOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  contentContainer: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 30 },
  topHeader: { position: 'absolute', top: 50, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sourceText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  timeText: { color: '#ccc', fontSize: 12 },
  categoryBadge: { backgroundColor: '#4A90E2', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 16 },
  categoryText: { color: '#fff', fontSize: 12, fontWeight: 'bold', letterSpacing: 0.5 },
  headline: { color: '#ffffff', fontSize: 28, fontWeight: '800', lineHeight: 34, marginBottom: 16 },
  summary: { color: '#e0e0e0', fontSize: 16, lineHeight: 24, marginBottom: 24, fontWeight: '400' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', paddingTop: 16 },
  hintText: { color: '#888', fontSize: 12, fontStyle: 'italic' },
  iconGroup: { flexDirection: 'row' },
  // Upload Styles
  uploadContainer: { flex: 1, backgroundColor: '#0A0A0A' },
  uploadScroll: { padding: 24, paddingBottom: 60 },
  uploadHeader: { marginBottom: 30, marginTop: 40 },
  uploadTitle: { fontSize: 32, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  uploadSubtitle: { fontSize: 16, color: '#888', lineHeight: 22 },
  mediaUploadBox: { height: 160, backgroundColor: '#1A1A1A', borderRadius: 16, borderWidth: 1, borderColor: '#333', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  mediaUploadText: { color: '#4A90E2', fontSize: 16, fontWeight: '600', marginTop: 12 },
  mediaUploadSubText: { color: '#666', fontSize: 12, marginTop: 4 },
  inputGroup: { marginBottom: 20 },
  inputLabel: { color: '#CCC', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  textInput: { backgroundColor: '#1A1A1A', borderRadius: 12, borderWidth: 1, borderColor: '#333', color: '#FFF', padding: 16, fontSize: 16 },
  textArea: { height: 120, textAlignVertical: 'top' },
  submitBtn: { backgroundColor: '#4A90E2', borderRadius: 12, paddingVertical: 18, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  // Auth Styles
  loginContainer: { flex: 1, backgroundColor: '#0A0A0A', justifyContent: 'center', alignItems: 'center', padding: 20 },
  loginTitle: { fontSize: 36, fontWeight: 'bold', color: '#FFF', marginBottom: 10, textAlign: 'center' },
  loginSubtitle: { fontSize: 18, color: '#888', textAlign: 'center', paddingHorizontal: 20 },
  logoutBtn: { backgroundColor: '#FF3B30', paddingHorizontal: 30, paddingVertical: 15, borderRadius: 25 },
  logoutBtnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' }
});
