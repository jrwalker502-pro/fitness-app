package com.jrwalker.fitness;

import android.service.notification.NotificationListenerService;

/**
 * Empty notification listener. Its only job is to EXIST and be user-enabled in
 * Settings → Notification access — that's what grants MediaSessionManager.getActiveSessions()
 * permission to read/control other apps' media sessions. No notification handling needed.
 */
public class MediaRemoteListener extends NotificationListenerService {}
