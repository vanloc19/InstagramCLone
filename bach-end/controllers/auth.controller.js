import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import { OAuth2Client } from 'google-auth-library';
import { getIO } from '../middlewares/socket.middleware.js';
import { getAllowedOrigins } from '../middlewares/cors.middleware.js';

const getCookieOptions = (withMaxAge = true) => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'None' : 'Lax',
    ...(withMaxAge ? { maxAge: 30 * 24 * 60 * 60 * 1000 } : {}),
    path: '/'
  };
};

export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp đầy đủ thông tin'
      });
    }

    const user = await User.findOne({
      $or: [
        { username: identifier },
        { email: identifier },
        { phoneNumber: identifier }
      ]
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác'
      });
    }

    // Cập nhật lastActive
    user.lastActive = new Date();
    await user.save();

    // Tạo JWT token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Thêm vào onlineUsers và broadcast status
    const io = getIO();
    if (io && io.onlineUsers) {
      const userSockets = io.onlineUsers.get(user._id.toString()) || new Set();
      io.onlineUsers.set(user._id.toString(), userSockets);

      io.emit('userStatusChange', {
        userId: user._id.toString(),
        status: 'online'
      });
    }

    // Cài đặt cookie bảo mật
    res.cookie('token', token, getCookieOptions(true));

    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      token,
      cookieSet: true,
      user: {
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        profilePicture: user.profilePicture,
        bio: user.bio,
        followers: user.followers,
        following: user.following,
        posts: user.posts,
        isPrivate: user.isPrivate,
        authType: user.authType,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastActive: user.lastActive
      }
    });

  } catch (error) {
    console.error('Lỗi đăng nhập:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server'
    });
  }
};

export const register = async (req, res) => {
  try {
    const { username, fullName, email, phoneNumber, password } = req.body;

    // Validate required fields
    if (!username || !fullName || !password || (!email && !phoneNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng điền đầy đủ thông tin bắt buộc'
      });
    }

    // Check if user already exists with username
    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({
        success: false,
        message: 'Tên người dùng này đã được sử dụng'
      });
    }

    // Check if user already exists with email (if provided)
    if (email) {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'Email này đã được sử dụng'
        });
      }
    }

    // Check if user already exists with phone number (if provided)
    if (phoneNumber) {
      const existingPhone = await User.findOne({ phoneNumber });
      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: 'Số điện thoại này đã được sử dụng'
        });
      }
    }

    // Create new user
    const newUser = new User({
      username,
      fullName,
      email,
      phoneNumber,
      password, // Lưu ý: Password sẽ được hash trong schema thông qua pre-save middleware
      authType: 'local'
    });

    // Lưu user vào database
    await newUser.save();

    // Tạo JWT token
    const token = jwt.sign(
      { id: newUser._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Return response
    res.status(201).json({
      success: true,
      message: 'Đăng ký thành công',
      token,
      user: {
        id: newUser._id,
        username: newUser.username,
        fullName: newUser.fullName,
        email: newUser.email,
        phoneNumber: newUser.phoneNumber,
        profilePicture: newUser.profilePicture,
        bio: newUser.bio,
        followers: newUser.followers,
        following: newUser.following,
        isPrivate: newUser.isPrivate,
        authType: newUser.authType,
        createdAt: newUser.createdAt,
        updatedAt: newUser.updatedAt
      }
    });
  } catch (error) {
    console.error('Lỗi đăng ký:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ'
    });
  }
};

export const logout = async (req, res) => {
  try {
    const userId = req.user?.id;

    if (userId) {
      // Cập nhật lastActive khi logout
      await User.findByIdAndUpdate(userId, {
        lastActive: new Date()
      });

      // Xóa khỏi danh sách online users và broadcast
      const io = getIO();
      if (io && io.onlineUsers) {
        io.onlineUsers.delete(userId.toString());

        io.emit('userStatusChange', {
          userId: userId.toString(),
          status: 'offline'
        });
      }
    }

    res.clearCookie('token', getCookieOptions(false));

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const checkAuth = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    // Cập nhật token để gia hạn nếu cần
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Làm mới cookie và set cookie mới
    res.cookie('token', token, getCookieOptions(true));

    res.status(200).json({
      success: true,
      user,
      token, // Thêm token để frontend lưu nếu cần
      cookieSet: true
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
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
  const fallback = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
  if (!candidate || typeof candidate !== 'string') return fallback;
  const normalized = candidate.trim().replace(/\/+$/, '');
  const allowed = getAllowedOrigins();
  return allowed.includes(normalized) ? normalized : fallback;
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

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('oauth_google_state', nonce, {
      httpOnly: true,
      secure: isProd,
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

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: '30d',
    });

    res.cookie('token', token, getCookieOptions(true));

    const redirectParams = new URLSearchParams({
      token,
      cookieSet: 'true',
      id: String(user._id),
      username: user.username,
    });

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

    // Tạo JWT token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Set cookie cho trình duyệt
    res.cookie('token', token, getCookieOptions(true));

    // Trả về thông tin người dùng và token
    res.status(200).json({
      success: true,
      message: 'Đăng nhập Google thành công',
      token,
      cookieSet: true,
      user: {
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        profilePicture: user.profilePicture,
        bio: user.bio,
        followers: user.followers,
        following: user.following,
        posts: user.posts,
        isPrivate: user.isPrivate,
        authType: user.authType,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });
  } catch (error) {
    console.error('Lỗi xác thực Google:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xác thực với Google'
    });
  }
};