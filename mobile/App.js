import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, FlatList, Image, Dimensions,
  ActivityIndicator, TouchableOpacity, Linking, SafeAreaView,
  StatusBar, TextInput, ScrollView, KeyboardAvoidingView, Platform
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as SecureStore from 'expo-secure-store';
import * as AuthSession from 'expo-auth-session';

WebBrowser.maybeCompleteAuthSession();

const { width, height } = Dimensions.get('window');

const API_BASE_URL = "http://192.168.29.126:8000/api/v1"; // Updated to use your local IP instead of localhost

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

  // --- Google Auth Session Request ---
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: '501615691084-0i8co3j7aivorb580ukoe7j5htp1qpps.apps.googleusercontent.com',
  }, { useProxy: true });

  useEffect(() => {
    checkExistingAuth();
  }, []);

  useEffect(() => {
    console.log("Auth Response State:", response?.type);
    if (response?.type === 'success') {
      const { id_token } = response.params;
      if (id_token) {
        console.log("ID Token received, authenticating with backend...");
        handleBackendLogin(id_token);
      } else {
        console.error("Success without ID Token. Params:", response.params);
        alert("Authentication succeeded, but no token was retrieved.");
      }
    } else if (response?.type === 'error') {
      console.error("Google Auth Error:", response.error);
      alert("Google Auth Error: " + (response.error?.description || "Check console"));
    }
  }, [response]);

  const checkExistingAuth = async () => {
    try {
      const token = await SecureStore.getItemAsync('access_token');
      if (token) setIsAuthenticated(true);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleBackendLogin = async (idToken) => {
    try {
      if (!idToken) throw new Error("No ID Token received from Google");

      const res = await axios.post(`${API_BASE_URL}/auth/google`, {
        token: idToken
      });

      if (res.data.access_token) {
        await SecureStore.setItemAsync('access_token', res.data.access_token);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error("Backend Login failed:", error);
      alert("Login failed. Please try again.");
    }
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('access_token');
    setIsAuthenticated(false);
  };

  if (isInitializing) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#4A90E2" /></View>;
  }

  // Removed the full-screen authentication gate to allow Guest access.


  return (
    <SafeAreaView style={styles.appContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* Content Area */}
      <View style={styles.contentArea}>
        {currentTab === 'feed' && <NewsFeed isAuthenticated={isAuthenticated} setCurrentTab={setCurrentTab} />}
        {currentTab === 'saved' && (
          isAuthenticated ? <SavedNews /> : (
            <View style={styles.center}>
              <Ionicons name="lock-closed" size={80} color="#333" />
              <Text style={styles.loginPromptText}>Login to see your saved articles</Text>
              <TouchableOpacity style={styles.smallLoginBtn} onPress={() => setCurrentTab('profile')}>
                <Text style={styles.smallLoginBtnText}>Go to Login</Text>
              </TouchableOpacity>
            </View>
          )
        )}
        {currentTab === 'upload' && (
          isAuthenticated ? <CitizenUpload /> : (
            <View style={styles.center}>
              <Ionicons name="pencil" size={80} color="#333" />
              <Text style={styles.loginPromptText}>Login to post your own news</Text>
              <TouchableOpacity style={styles.smallLoginBtn} onPress={() => setCurrentTab('profile')}>
                <Text style={styles.smallLoginBtnText}>Go to Login</Text>
              </TouchableOpacity>
            </View>
          )
        )}
        {currentTab === 'profile' && (
          <View style={styles.center}>
            {isAuthenticated ? (
              <>
                <Text style={{ color: '#fff', fontSize: 24, marginBottom: 20 }}>Your Profile</Text>
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                  <Text style={styles.logoutBtnText}>Log Out</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.loginContainer}>
                <Ionicons name="planet-outline" size={80} color="#4A90E2" style={{ marginBottom: 20 }} />
                <Text style={styles.loginTitleSmall}>Welcome to AI News</Text>
                <Text style={styles.loginSubtitleSmall}>Sign in to save articles and post news.</Text>
                <TouchableOpacity 
                  style={styles.googleBtn} 
                  disabled={!request}
                  onPress={() => promptAsync()}
                >
                  <Ionicons name="logo-google" size={24} color="#FFF" style={{ marginRight: 15 }} />
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('feed')}>
          <Ionicons name={currentTab === 'feed' ? "navigate" : "navigate-outline"} size={26} color={currentTab === 'feed' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'feed' && styles.tabTextActive]}>Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('saved')}>
          <Ionicons name={currentTab === 'saved' ? "bookmark" : "bookmark-outline"} size={26} color={currentTab === 'saved' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'saved' && styles.tabTextActive]}>Saved</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('upload')}>
          <Ionicons name={currentTab === 'upload' ? "add-circle" : "add-circle-outline"} size={26} color={currentTab === 'upload' ? "#4A90E2" : "#888"} />
          <Text style={[styles.tabText, currentTab === 'upload' && styles.tabTextActive]}>Post</Text>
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
const NewsFeed = ({ isAuthenticated, setCurrentTab }) => {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => { 
    console.log("NewsFeed mounted, isAuthenticated:", isAuthenticated);
    fetchNews(0); 
  }, []);

  const fetchNews = async (skipCount = 0, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else if (skipCount === 0) {
        setLoading(true);
      }
      
      const response = await axios.get(`${API_BASE_URL}/feed`, {
        params: { skip: skipCount, limit: 10 }
      });
      
      if (response.data && Array.isArray(response.data)) {
        if (isRefresh || skipCount === 0) {
          setNews(response.data);
        } else {
          setNews(prev => [...prev, ...response.data]);
        }
        setHasMore(response.data.length === 10);
        setSkip(skipCount + response.data.length);
        setError(null);
      }
    } catch (err) {
      console.error("Feed fetch error:", err);
      setError("Failed to load news. Please check your connection and try again.");
      
      // Show placeholder if first load
      if (skipCount === 0 && news.length === 0) {
        setNews([
          {
            id: 1,
            headline: "Welcome to AI News",
            summary: "Pull down to refresh when connected to the internet.",
            source_name: "AI News Platform",
            thumbnail_url: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?q=80&w=1000&auto=format&fit=crop",
            category: "GENERAL",
            published_at: new Date().toISOString()
          }
        ]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setSkip(0);
    fetchNews(0, true);
  };

  const handleEndReached = () => {
    if (!loading && hasMore) {
      fetchNews(skip);
    }
  };

  if (loading && news.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4A90E2" />
        <Text style={{ color: '#888', marginTop: 20 }}>Loading news...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      <FlatList
        data={news}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        renderItem={({ item }) => (
          <NewsCard 
            key={item.id} 
            item={item} 
            onRefresh={handleRefresh} 
            isAuthenticated={isAuthenticated}
            onPromptLogin={() => setCurrentTab('profile')}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={50} color="#666" />
            <Text style={styles.emptyStateText}>No news available</Text>
            <TouchableOpacity 
              style={[styles.retryBtn, { marginTop: 20 }]} 
              onPress={() => fetchNews(0)}
            >
              <Text style={styles.retryBtnText}>Retry Fetch</Text>
            </TouchableOpacity>
          </View>
        }
        ListFooterComponent={
          hasMore && news.length > 0 && (
            <View style={styles.loadingFooter}>
              <ActivityIndicator size="small" color="#4A90E2" />
            </View>
          )
        }
      />
    </View>
  );
};

// --- 3. Individual News Card ---
const NewsCard = ({ item, onRefresh, isAuthenticated, onPromptLogin }) => {
  const [lastPress, setLastPress] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [savingLoading, setSavingLoading] = useState(false);

  const handlePress = () => {
    const time = new Date().getTime();
    if (time - lastPress < 300 && item.original_url) {
      Linking.openURL(item.original_url).catch(err => console.error("Couldn't load page", err));
    }
    setLastPress(time);
  };

  const handleSaveArticle = async () => {
    if (!isAuthenticated) {
      alert("Please login to save articles!");
      onPromptLogin();
      return;
    }
    setSavingLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/articles/${item.id}/save`);
      setIsSaved(true);
    } catch (err) {
      console.error("Save error:", err);
      alert("Failed to save article. Please try again.");
    } finally {
      setSavingLoading(false);
    }
  };

  const handleShare = () => {
    if (item.original_url) {
      Linking.openURL(`https://twitter.com/intent/tweet?url=${encodeURIComponent(item.original_url)}&text=${encodeURIComponent(item.headline)}`);
    }
  };

  const formattedDate = new Date(item.published_at).toLocaleDateString([], { 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <TouchableOpacity 
      activeOpacity={1} 
      onPress={handlePress} 
      style={styles.cardContainer}
    >
      <Image 
        source={{ uri: item.thumbnail_url || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?q=80&w=1000&auto=format&fit=crop' }} 
        style={styles.backgroundImage} 
        resizeMode="cover"
      />
      <View style={styles.gradientOverlay} />
      <View style={styles.contentContainer}>
        <View style={styles.topHeader}>
          <Text style={styles.sourceText}>{item.source_name || 'News Source'}</Text>
          <Text style={styles.timeText}>{formattedDate}</Text>
        </View>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{item.category || 'GENERAL'}</Text>
        </View>
        <Text style={styles.headline} numberOfLines={3}>{item.headline}</Text>
        <Text style={styles.summary} numberOfLines={4}>{item.summary}</Text>
        <View style={styles.actionRow}>
          <Text style={styles.hintText}>Double-tap to read full article</Text>
          <View style={styles.iconGroup}>
            <TouchableOpacity
              disabled={savingLoading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={handleSaveArticle}
            >
              {savingLoading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons 
                  name={isSaved ? "bookmark" : "bookmark-outline"} 
                  size={24} 
                  color={isSaved ? "#FFD700" : "#FFF"} 
                />
              )}
            </TouchableOpacity>
            <TouchableOpacity 
              style={{ marginLeft: 20 }} 
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={handleShare}
            >
              <Ionicons name="share-social-outline" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};


// --- 4. Saved News Component ---
const SavedNews = () => {
  const [savedNews, setSavedNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSavedNews();
  }, []);

  const fetchSavedNews = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/saved-news`);
      
      if (response.data && Array.isArray(response.data)) {
        setSavedNews(response.data);
        setError(null);
      }
    } catch (err) {
      console.error("Saved news fetch error:", err);
      setError("Failed to load saved articles. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4A90E2" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ color: '#888', marginBottom: 20 }}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchSavedNews}>
          <Text style={styles.retryBtnText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={savedNews}
      keyExtractor={(item) => String(item.id)}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.listContainer}
      renderItem={({ item }) => (
        <View style={styles.savedNewsItem}>
          <Image
            source={{ uri: item.thumbnail_url || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?q=80&w=1000' }}
            style={styles.savedNewsImage}
            resizeMode="cover"
          />
          <View style={styles.savedNewsContent}>
            <Text style={styles.savedNewsCategory}>{item.category}</Text>
            <Text style={styles.savedNewsHeadline} numberOfLines={2}>{item.headline}</Text>
            <Text style={styles.savedNewsSummary} numberOfLines={2}>{item.summary}</Text>
            <View style={styles.savedNewsFooter}>
              <Text style={styles.savedNewsSource}>{item.source_name}</Text>
              <TouchableOpacity onPress={() => item.original_url && Linking.openURL(item.original_url)}>
                <Text style={styles.readMore}>Read →</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      ListEmptyComponent={
        <View style={[styles.emptyState, { paddingTop: 100 }]}>
          <Ionicons name="bookmark-outline" size={60} color="#666" />
          <Text style={styles.emptyStateText}>No saved articles yet</Text>
          <Text style={styles.emptyStateSubtext}>Articles you save will appear here</Text>
        </View>
      }
    />
  );
};

// --- 5. Citizen Journalism Upload Component ---
const CitizenUpload = () => {
  const [headline, setHeadline] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState(''); // 'success' or 'error'

  const handleSubmit = async () => {
    if (!headline.trim()) {
      setMessage('Please enter a headline');
      setMessageType('error');
      return;
    }

    if (!details.trim()) {
      setMessage('Please provide details');
      setMessageType('error');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/articles`, {
        headline,
        summary: details,
        original_url: sourceUrl,
        is_citizen_post: true,
        status: 'pending'
      });

      if (response.status === 200 || response.status === 201) {
        setMessage('Article submitted successfully! It will be reviewed by our AI system.');
        setMessageType('success');
        setHeadline('');
        setDetails('');
        setSourceUrl('');
        
        // Clear message after 3 seconds
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      console.error("Submit error:", err);
      setMessage(err.response?.data?.detail || 'Failed to submit article. Please try again.');
      setMessageType('error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.uploadContainer}>
      <ScrollView contentContainerStyle={styles.uploadScroll}>
        <View style={styles.uploadHeader}>
          <Text style={styles.uploadTitle}>Submit News</Text>
          <Text style={styles.uploadSubtitle}>Share on-the-ground updates. Submit for AI review and community fact-checking.</Text>
        </View>

        {message && (
          <View style={[styles.messageBanner, messageType === 'success' ? styles.successBanner : styles.errorBannerSmall]}>
            <Ionicons 
              name={messageType === 'success' ? "checkmark-circle" : "alert-circle"} 
              size={20} 
              color={messageType === 'success' ? "#4ADE80" : "#FF6B6B"}
            />
            <Text style={[styles.messageText, messageType === 'success' ? styles.successText : styles.errorText]}>
              {message}
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>
            <Text style={{ color: '#FF6B6B' }}>*</Text> Headline
          </Text>
          <TextInput
            style={styles.textInput}
            placeholder="What's the news headline?"
            placeholderTextColor="#666"
            value={headline}
            onChangeText={setHeadline}
            maxLength={200}
            editable={!submitting}
          />
          <Text style={styles.charCount}>{headline.length}/200</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>
            <Text style={{ color: '#FF6B6B' }}>*</Text> Details (Will be AI Summarized)
          </Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Provide full context, facts, and details..."
            placeholderTextColor="#666"
            value={details}
            onChangeText={setDetails}
            multiline
            numberOfLines={5}
            editable={!submitting}
            maxLength={2000}
          />
          <Text style={styles.charCount}>{details.length}/2000</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Proof/Source URL (Optional)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. twitter.com/post/... or news link..."
            placeholderTextColor="#666"
            value={sourceUrl}
            onChangeText={setSourceUrl}
            autoCapitalize="none"
            editable={!submitting}
            keyboardType="url"
          />
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#4A90E2" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.infoTitle}>Community Guidelines</Text>
            <Text style={styles.infoText}>
              • Be factual and specific{'\n'}
              • Include sources when possible{'\n'}
              • Avoid unverified claims{'\n'}
              • Your submission will be reviewed
            </Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Text style={styles.submitBtnText}>Submit for Review</Text>
          )}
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
  logoutBtnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  googleBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#4285F4', 
    paddingHorizontal: 25, 
    paddingVertical: 15, 
    borderRadius: 30, 
    marginTop: 40,
    width: 280,
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  googleBtnText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
  // Error & Info Banners
  errorBanner: { backgroundColor: '#FF6B6B', paddingHorizontal: 20, paddingVertical: 12, marginBottom: 16, borderRadius: 8, flexDirection: 'row', alignItems: 'center' },
  errorBannerSmall: { backgroundColor: '#FFE5E5', paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16, borderRadius: 8, flexDirection: 'row', alignItems: 'center' },
  errorText: { color: '#FFF', fontSize: 14, marginLeft: 8, fontWeight: '500' },
  messageBanner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16, borderRadius: 8 },
  messageText: { marginLeft: 12, flex: 1, fontSize: 14, fontWeight: '500' },
  successBanner: { backgroundColor: '#E8F5E9' },
  successText: { color: '#2E7D32' },
  // Empty State
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyStateText: { color: '#CCC', fontSize: 18, fontWeight: '600', marginTop: 20, textAlign: 'center' },
  emptyStateSubtext: { color: '#888', fontSize: 14, marginTop: 8, textAlign: 'center' },
  // Saved News
  listContainer: { paddingHorizontal: 16, paddingVertical: 16 },
  savedNewsItem: { backgroundColor: '#1A1A1A', borderRadius: 12, overflow: 'hidden', marginBottom: 16, flexDirection: 'row' },
  savedNewsImage: { width: 100, height: 100, backgroundColor: '#222' },
  savedNewsContent: { flex: 1, padding: 12, justifyContent: 'space-between' },
  savedNewsCategory: { color: '#4A90E2', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  savedNewsHeadline: { color: '#FFF', fontSize: 14, fontWeight: '600', marginVertical: 4 },
  savedNewsSummary: { color: '#888', fontSize: 12, lineHeight: 16 },
  savedNewsFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  savedNewsSource: { color: '#AAA', fontSize: 11 },
  readMore: { color: '#4A90E2', fontSize: 12, fontWeight: '600' },
  // Buttons
  retryBtn: { backgroundColor: '#4A90E2', paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25 },
  retryBtnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  submitBtnDisabled: { opacity: 0.5 },
  // Input Enhancements
  charCount: { color: '#666', fontSize: 11, marginTop: 4, textAlign: 'right' },
  infoBox: { backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 24, flexDirection: 'row', borderLeftWidth: 4, borderLeftColor: '#4A90E2' },
  infoTitle: { color: '#FFF', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  infoText: { color: '#AAA', fontSize: 12, lineHeight: 18 },
  // Loading
  loadingFooter: { paddingVertical: 20, alignItems: 'center' },
  // Guest Logic Styles
  loginPromptText: { color: '#888', fontSize: 18, marginTop: 20, textAlign: 'center', paddingHorizontal: 40 },
  smallLoginBtn: { backgroundColor: '#4A90E2', paddingHorizontal: 25, paddingVertical: 12, borderRadius: 20, marginTop: 20 },
  smallLoginBtnText: { color: '#FFF', fontWeight: 'bold' },
  loginTitleSmall: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  loginSubtitleSmall: { fontSize: 14, color: '#888', textAlign: 'center', marginBottom: 20 }
});

