import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import RefreshToken from '../models/refreshToken.model.js';
import { OAuth2Client } from 'google-auth-library';
import { getIO } from '../middlewares/socket.middleware.js';
import { getAllowedOrigins } from '../middlewares/cors.middleware.js';
import { getBuffedFollowersForUsername } from '../helper/realisticEngagement.js';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  consumeOneTimeOAuthCode,
  createOneTimeOAuthCode,
  generateOpaqueToken,
  hashToken,
  signAccessToken,
} from '../utils/cryptoToken.js';

const REFRESH_COOKIE_NAME = 'ig_rt';
const SESSION_HINT_COOKIE_NAME = 'ig_session_hint';

const isSecureRequest = (req) => {
  if (!req) return process.env.NODE_ENV === 'production';
  const forwarded = req.headers?.['x-forwarded-proto'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  if (req.secure || req.protocol === 'https') return true;
  const host = String(req.get?.('host') || '').toLowerCase();
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
    return false;
  }
  return process.env.NODE_ENV === 'production';
};

const getRefreshCookieOptions = (withMaxAge = true, req = null) => {
  const secure = isSecureRequest(req);
  return {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    ...(withMaxAge ? { maxAge: REFRESH_TOKEN_TTL_MS } : {}),
    path: '/',
  };
};

const getSessionHintCookieOptions = (withMaxAge = true, req = null) => {
  const secure = isSecureRequest(req);
  return {
    httpOnly: false,
    secure,
    sameSite: 'Lax',
    ...(withMaxAge ? { maxAge: REFRESH_TOKEN_TTL_MS } : {}),
    path: '/',
  };
};

const clearAllSessionCookies = (res, req = null) => {
  const secure = isSecureRequest(req);
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions(false, req));
  res.clearCookie(SESSION_HINT_COOKIE_NAME, getSessionHintCookieOptions(false, req));
  res.clearCookie('token', {
    httpOnly: true,
    secure,
    sameSite: secure ? 'None' : 'Lax',
    path: '/',
  });
};

const sanitizeAuthUser = (user) => {
  const realFollowers = Array.isArray(user.followers) ? user.followers : [];
  const realFollowing = Array.isArray(user.following) ? user.following : [];
  const buffedFollowers = getBuffedFollowersForUsername(user.username);
  return {
    _id: user._id,
    id: String(user._id),
    username: user.username,
    fullName: user.fullName || '',
    email: user.email || '',
    phoneNumber: user.phoneNumber || '',
    profilePicture: user.profilePicture || '',
    bio: user.bio || '',
    website: user.website || '',
    gender: user.gender || '',
    followers: realFollowers,
    following: realFollowing,
    followersCount: realFollowers.length + buffedFollowers,
    followingCount: realFollowing.length,
    posts: user.posts || [],
    checkMark: Boolean(user.checkMark),
    isPrivate: Boolean(user.isPrivate),
    showThreadsBadge: Boolean(user.showThreadsBadge),
    showActivityStatus: user.showActivityStatus !== false,
    notificationPreferences: user.notificationPreferences,
    language: user.language || 'vi',
    authType: user.authType || 'local',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastActive: user.lastActive,
  };
};

async function issueAuthSession(req, res, user, existingFamilyId = null) {
  const accessToken = signAccessToken(user._id);
  const rawRefreshToken = generateOpaqueToken(48);
  const tokenHash = hashToken(rawRefreshToken);
  const familyId = existingFamilyId || generateOpaqueToken(18);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await RefreshToken.create({
    user: user._id,
    tokenHash,
    familyId,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
    ipAddress: String(req.ip || req.socket?.remoteAddress || '').slice(0, 64),
    expiresAt,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  const secure = isSecureRequest(req);
  res.cookie(REFRESH_COOKIE_NAME, rawRefreshToken, getRefreshCookieOptions(true, req));
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', getSessionHintCookieOptions(true, req));
  // Remove legacy 30-day token cookie once upgraded to rotated refresh cookie
  res.clearCookie('token', {
    httpOnly: true,
    secure,
    sameSite: secure ? 'None' : 'Lax',
    path: '/',
  });

  return {
    accessToken,
    tokenHash,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    user: sanitizeAuthUser(user),
  };
}

export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ thông tin',
      });
    }

    const user = await User.findOne({
      $or: [
        { username: identifier },
        { email: identifier },
        { phoneNumber: identifier },
      ],
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác',
      });
    }

    user.lastActive = new Date();
    await user.save();

    const io = getIO();
    if (io && io.onlineUsers) {
      const userSockets = io.onlineUsers.get(user._id.toString()) || new Set();
      io.onlineUsers.set(user._id.toString(), userSockets);

      io.emit('userStatusChange', {
        userId: user._id.toString(),
        status: 'online',
      });
    }

    const session = await issueAuthSession(req, res, user);

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      accessToken: session.accessToken,
      token: session.accessToken,
      expiresIn: session.expiresIn,
      cookieSet: true,
      user: session.user,
    });
  } catch (error) {
    console.error('Lỗi đăng nhập:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server',
    });
  }
};

export const register = async (req, res) => {
  try {
    const { username, fullName, email, phoneNumber, password } = req.body;

    if (!username || !fullName || !password || (!email && !phoneNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng điền đầy đủ thông tin bắt buộc',
      });
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({
        success: false,
        message: 'Tên người dùng này đã được sử dụng',
      });
    }

    if (email) {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'Email này đã được sử dụng',
        });
      }
    }

    if (phoneNumber) {
      const existingPhone = await User.findOne({ phoneNumber });
      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: 'Số điện thoại này đã được sử dụng',
        });
      }
    }

    const newUser = new User({
      username,
      fullName,
      email,
      phoneNumber,
      password,
      authType: 'local',
    });

    await newUser.save();

    const session = await issueAuthSession(req, res, newUser);

    return res.status(201).json({
      success: true,
      message: 'Đăng ký thành công',
      accessToken: session.accessToken,
      token: session.accessToken,
      expiresIn: session.expiresIn,
      cookieSet: true,
      user: session.user,
    });
  } catch (error) {
    console.error('Lỗi đăng ký:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ',
    });
  }
};

// Rotate HttpOnly refresh token -> mint fresh 15m access token + new refresh token (with reuse detection)
export const refreshSession = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const rawRt = req.cookies?.[REFRESH_COOKIE_NAME];

    // Seamless one-time migration from legacy `token` cookie if user was logged in before upgrade
    if (!rawRt && req.cookies?.token) {
      try {
        const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
        const legacyUser = await User.findById(decoded.id).select('-password');
        if (legacyUser) {
          const session = await issueAuthSession(req, res, legacyUser);
          return res.status(200).json({
            success: true,
            accessToken: session.accessToken,
            token: session.accessToken,
            expiresIn: session.expiresIn,
            cookieSet: true,
            user: session.user,
          });
        }
      } catch {
        // Legacy cookie invalid; fall through to 401
      }
    }

    if (!rawRt) {
      clearAllSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: 'NO_REFRESH_TOKEN',
        message: 'Phiên đăng nhập đã hết hạn',
      });
    }

    const presentedHash = hashToken(rawRt);
    const storedToken = await RefreshToken.findOne({ tokenHash: presentedHash });

    if (!storedToken) {
      clearAllSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Phiên đăng nhập không hợp lệ',
      });
    }

    // Reuse detection: if an already-rotated/revoked token is replayed, revoke the entire token family!
    if (storedToken.revokedAt) {
      await RefreshToken.updateMany(
        { familyId: storedToken.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      clearAllSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: 'SESSION_REVOKED',
        message: 'Phát hiện phiên đăng nhập bất thường, vui lòng đăng nhập lại',
      });
    }

    if (storedToken.expiresAt <= new Date()) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      clearAllSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: 'REFRESH_EXPIRED',
        message: 'Phiên đăng nhập đã hết hạn',
      });
    }

    const user = await User.findById(storedToken.user).select('-password');
    if (!user) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      clearAllSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Không tìm thấy tài khoản',
      });
    }

    // Rotate refresh token inside the same family
    const nextSession = await issueAuthSession(
      req,
      res,
      user,
      storedToken.familyId
    );
    storedToken.revokedAt = new Date();
    storedToken.replacedByHash = nextSession.tokenHash;
    await storedToken.save();

    return res.status(200).json({
      success: true,
      accessToken: nextSession.accessToken,
      token: nextSession.accessToken,
      expiresIn: nextSession.expiresIn,
      cookieSet: true,
      user: nextSession.user,
    });
  } catch (error) {
    console.error('Lỗi làm mới phiên đăng nhập:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ',
    });
  }
};

// Exchange short-lived single-use OAuth code for first-party HttpOnly refresh cookie + RAM access token
export const exchangeOAuthCode = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const userId = consumeOneTimeOAuthCode(code);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Mã xác thực OAuth không hợp lệ hoặc đã hết hạn',
      });
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Không tìm thấy tài khoản',
      });
    }

    const session = await issueAuthSession(req, res, user);
    return res.status(200).json({
      success: true,
      message: 'Đăng nhập Google thành công',
      accessToken: session.accessToken,
      token: session.accessToken,
      expiresIn: session.expiresIn,
      cookieSet: true,
      user: session.user,
    });
  } catch (error) {
    console.error('Lỗi đổi mã OAuth:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ',
    });
  }
};

export const logout = async (req, res) => {
  try {
    let userId = req.user?.id || null;

    // Revoke refresh token family even if access token is already expired
    const rawRt = req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawRt) {
      const tokenHash = hashToken(rawRt);
      const stored = await RefreshToken.findOne({ tokenHash });
      if (stored) {
        if (!userId) userId = stored.user?.toString() || null;
        await RefreshToken.updateMany(
          { familyId: stored.familyId, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
      }
    }

    if (userId) {
      await User.findByIdAndUpdate(userId, {
        lastActive: new Date(),
      });

      const io = getIO();
      if (io && io.onlineUsers) {
        io.onlineUsers.delete(userId.toString());

        io.emit('userStatusChange', {
          userId: userId.toString(),
          status: 'offline',
        });
      }
    }

    clearAllSessionCookies(res);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch {
    clearAllSessionCookies(res);
    return res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

export const checkAuth = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Không tìm thấy tài khoản',
      });
    }

    return res.status(200).json({
      success: true,
      user: sanitizeAuthUser(user),
      cookieSet: true,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

const client = new OAuth2Client(process.env.GOOGLE_APP_ID);

const getGoogleRedirectUri = (req) => {
  const configured = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;

  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string' && forwardedProto.trim()
      ? forwardedProto.split(',')[0].trim()
      : req.protocol || 'http';
  const host = req.get('host');
  return `${proto}://${host}/api/auth/google/callback`;
};

const getSafeFrontendUrl = (candidate) => {
  const allowed = getAllowedOrigins();
  const envFallback = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
  const fallback = envFallback || allowed[0] || '';
  if (!candidate || typeof candidate !== 'string') return fallback;
  const normalized = candidate.trim().replace(/\/+$/, '');
  if (allowed.includes(normalized)) return normalized;
  if (process.env.NODE_ENV !== 'production' && /^https?:\/\/[^/\s]+$/i.test(normalized)) {
    return normalized;
  }
  return fallback;
};

const findOrCreateGoogleUser = async ({ googleId, email, name, picture }) => {
  let user = await User.findOne({ $or: [{ googleId }, { email }] });

  if (!user) {
    const usernameBase = email.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '') || 'user';
    let username = usernameBase;
    let counter = 1;

    let existingUsername = await User.findOne({ username });
    while (existingUsername) {
      username = `${usernameBase}${counter}`;
      counter++;
      existingUsername = await User.findOne({ username });
    }

    const password =
      crypto.randomBytes(12).toString('hex') + crypto.randomBytes(8).toString('hex');

    user = new User({
      googleId,
      username,
      fullName: name || username,
      email,
      password,
      profilePicture: picture || undefined,
      authType: 'google',
      lastActive: new Date(),
    });

    await user.save();
  } else {
    let changed = false;
    if (!user.googleId) {
      user.googleId = googleId;
      user.authType = 'google';
      changed = true;
    }
    if (
      picture &&
      (!user.profilePicture ||
        user.profilePicture ===
          'https://thumbs.dreamstime.com/b/default-avatar-profile-icon-vector-social-media-user-portrait-176256935.jpg')
    ) {
      user.profilePicture = picture;
      changed = true;
    }
    user.lastActive = new Date();
    if (changed) {
      await user.save();
    } else {
      await User.findByIdAndUpdate(user._id, { lastActive: user.lastActive });
    }
  }

  return user;
};

// Full-page Google OAuth 2.0 Redirect start
export const googleAuthStart = (req, res) => {
  try {
    const clientId = process.env.GOOGLE_APP_ID;
    const clientSecret = process.env.GOOGLE_APP_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(500).json({
        success: false,
        message: 'Chưa cấu hình GOOGLE_APP_ID hoặc GOOGLE_APP_SECRET trên server',
      });
    }

    const redirectUri = getGoogleRedirectUri(req);
    const frontendOrigin = getSafeFrontendUrl(req.query.frontendOrigin);
    const nonce = crypto.randomBytes(24).toString('hex');
    const statePayload = Buffer.from(
      JSON.stringify({ nonce, origin: frontendOrigin })
    ).toString('base64url');

    const secure = isSecureRequest(req);
    res.cookie('oauth_google_state', nonce, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      maxAge: 10 * 60 * 1000,
      path: '/',
    });

    const oauthClient = new OAuth2Client(clientId, clientSecret, redirectUri);
    const authUrl = oauthClient.generateAuthUrl({
      access_type: 'online',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
      state: statePayload,
    });

    return res.redirect(authUrl);
  } catch (error) {
    console.error('Lỗi khởi tạo Google OAuth redirect:', error);
    const fallbackUrl = getSafeFrontendUrl(req.query.frontendOrigin);
    return res.redirect(`${fallbackUrl}/accounts/login?oauthError=init_failed`);
  }
};

// Full-page Google OAuth 2.0 Callback
export const googleAuthCallback = async (req, res) => {
  let frontendUrl = getSafeFrontendUrl();

  try {
    const { code, state, error: oauthError } = req.query;

    let parsedState = null;
    if (typeof state === 'string' && state) {
      try {
        parsedState = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
        if (parsedState?.origin) {
          frontendUrl = getSafeFrontendUrl(parsedState.origin);
        }
      } catch {
        parsedState = null;
      }
    }

    const storedNonce = req.cookies?.oauth_google_state;
    res.clearCookie('oauth_google_state', { path: '/' });

    if (oauthError) {
      return res.redirect(
        `${frontendUrl}/accounts/login?oauthError=${encodeURIComponent(String(oauthError))}`
      );
    }

    if (!code || !parsedState?.nonce || !storedNonce || parsedState.nonce !== storedNonce) {
      return res.redirect(`${frontendUrl}/accounts/login?oauthError=invalid_state`);
    }

    const clientId = process.env.GOOGLE_APP_ID;
    const clientSecret = process.env.GOOGLE_APP_SECRET;
    const redirectUri = getGoogleRedirectUri(req);
    const oauthClient = new OAuth2Client(clientId, clientSecret, redirectUri);

    const { tokens } = await oauthClient.getToken(String(code));
    if (!tokens?.id_token) {
      return res.redirect(`${frontendUrl}/accounts/login?oauthError=missing_token`);
    }

    const ticket = await oauthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId,
    });

    const { email_verified, name, email, picture, sub: googleId } = ticket.getPayload();
    if (!email_verified || !email) {
      return res.redirect(`${frontendUrl}/accounts/login?oauthError=email_unverified`);
    }

    const user = await findOrCreateGoogleUser({ googleId, email, name, picture });

    // Issue short-lived single-use OAuth exchange code (never put JWT in browser URL/history!)
    const oauthCode = createOneTimeOAuthCode(user._id);
    const redirectParams = new URLSearchParams({ oauthCode });

    return res.redirect(`${frontendUrl}/?${redirectParams.toString()}`);
  } catch (error) {
    console.error('Lỗi callback Google OAuth:', error);
    return res.redirect(`${frontendUrl}/accounts/login?oauthError=callback_failed`);
  }
};

// Xử lý đăng nhập/đăng ký bằng Google (ID token popup flow — kept for backward compatibility)
export const googleAuth = async (req, res) => {
  try {
    const { tokenId } = req.body;

    if (!tokenId) {
      return res.status(400).json({
        success: false,
        message: 'Token không hợp lệ'
      });
    }

    // Xác thực token với Google
    const ticket = await client.verifyIdToken({
      idToken: tokenId,
      audience: process.env.GOOGLE_APP_ID
    });

    const { email_verified, name, email, picture, sub: googleId } = ticket.getPayload();

    // Kiểm tra email đã được xác thực chưa
    if (!email_verified) {
      return res.status(400).json({
        success: false,
        message: 'Email của bạn chưa được xác thực với Google'
      });
    }

    const user = await findOrCreateGoogleUser({ googleId, email, name, picture });

    const session = await issueAuthSession(req, res, user);

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập Google thành công',
      accessToken: session.accessToken,
      token: session.accessToken,
      expiresIn: session.expiresIn,
      cookieSet: true,
      user: session.user,
    });
  } catch (error) {
    console.error('Lỗi xác thực Google:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xác thực với Google'
    });
  }
};