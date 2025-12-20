#include <pebble.h>

#define KEY_STATUS 0

static Window *s_main_window;
static TextLayer *s_title_layer;
static TextLayer *s_status_layer;
static char s_status_buffer[128];

static void inbox_received_handler(DictionaryIterator *iter, void *context) {
  // Read status message
  Tuple *status_tuple = dict_find(iter, KEY_STATUS);

  if (status_tuple) {
    snprintf(s_status_buffer, sizeof(s_status_buffer), "%s", status_tuple->value->cstring);
    text_layer_set_text(s_status_layer, s_status_buffer);
    APP_LOG(APP_LOG_LEVEL_INFO, "Status update: %s", s_status_buffer);
  }
}

static void inbox_dropped_handler(AppMessageResult reason, void *context) {
  APP_LOG(APP_LOG_LEVEL_ERROR, "Message dropped: %d", (int)reason);
}

static void main_window_load(Window *window) {
  Layer *window_layer = window_get_root_layer(window);
  GRect bounds = layer_get_bounds(window_layer);

  // Create title layer
  s_title_layer = text_layer_create(GRect(0, 20, bounds.size.w, 40));
  text_layer_set_text(s_title_layer, "Sunrise & Sunset");
  text_layer_set_text_alignment(s_title_layer, GTextAlignmentCenter);
  text_layer_set_font(s_title_layer, fonts_get_system_font(FONT_KEY_GOTHIC_24_BOLD));
  layer_add_child(window_layer, text_layer_get_layer(s_title_layer));

  // Create status layer - make it bigger to show more info
  s_status_layer = text_layer_create(GRect(5, 70, bounds.size.w - 10, bounds.size.h - 75));
  text_layer_set_text(s_status_layer, "Loading...\n\nWaiting for JavaScript");
  text_layer_set_text_alignment(s_status_layer, GTextAlignmentLeft);
  text_layer_set_font(s_status_layer, fonts_get_system_font(FONT_KEY_GOTHIC_14));
  text_layer_set_overflow_mode(s_status_layer, GTextOverflowModeWordWrap);
  layer_add_child(window_layer, text_layer_get_layer(s_status_layer));
}

static void main_window_unload(Window *window) {
  text_layer_destroy(s_title_layer);
  text_layer_destroy(s_status_layer);
}

static void init(void) {
  // Register callbacks
  app_message_register_inbox_received(inbox_received_handler);
  app_message_register_inbox_dropped(inbox_dropped_handler);

  // Open AppMessage
  app_message_open(128, 128);

  // Create main Window
  s_main_window = window_create();
  window_set_window_handlers(s_main_window, (WindowHandlers) {
    .load = main_window_load,
    .unload = main_window_unload
  });
  window_stack_push(s_main_window, true);

  APP_LOG(APP_LOG_LEVEL_INFO, "App initialized");
}

static void deinit(void) {
  window_destroy(s_main_window);
}

int main(void) {
  init();
  app_event_loop();
  deinit();
}
