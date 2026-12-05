#!/bin/sh
htpasswd -bc /etc/nginx/.htpasswd "$TEST_USER" "$TEST_PASSWORD"