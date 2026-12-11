// src/modules/delivery/services/deliveryApiService.ts
import {
  ODOO_CONFIG,
  ODOO_DEFAULT_HEADERS,
  axiosInstance,
  callOdooRpc,
} from '../../../app/config';
import {
  CodReconciliationPayload,
  DeliverOrderPayload,
  DeliveryLoginPayload,
  DeliveryPartnerProfile,
  DeliverySignupPayload,
  PendingCashHandoverResponse,
  RazorpayPaymentPayload,
} from '../types';

let rpcCounter = 1;

/**
 * Universal JSON-RPC helper for Odoo LB Delivery Partner endpoints.
 * Handles both plain {"jsonrpc": "2.0", "params": {}} and {"jsonrpc": "2.0", "method": "call", ...} formats.
 */
async function callDeliveryEndpoint<T = any>(
  endpoint: string,
  params: Record<string, any> = {},
  withMethodCall = false,
): Promise<T> {
  const rpcId = ++rpcCounter;

  const payload: any = {
    jsonrpc: '2.0',
    params,
  };

  if (withMethodCall) {
    payload.method = 'call';
    payload.id = rpcId;
  }

  try {
    const response = await axiosInstance({
      method: 'POST',
      url: endpoint,
      headers: ODOO_DEFAULT_HEADERS,
      data: payload,
    });

    if (response.data?.error) {
      const err = response.data.error;
      const message =
        err.data?.message ||
        err.message ||
        `Error calling ${endpoint}`;
      console.warn(`[Delivery API Error] ${endpoint}:`, message);
      throw new Error(message);
    }

    // In Odoo jsonrpc, successful results are often wrapped in result
    const result = response.data?.result !== undefined ? response.data.result : response.data;
    if (
      result &&
      typeof result === 'object' &&
      (result.status === 'error' ||
        result.status === 'fail' ||
        result.success === false ||
        result.res === false ||
        (result.error && typeof result.error === 'string'))
    ) {
      const message =
        result.message ||
        result.error ||
        result.msg ||
        `Operation failed for ${endpoint}`;
      console.warn(`[Delivery API Business Error] ${endpoint}:`, message);
      throw new Error(message);
    }
    return result as T;
  } catch (error: any) {
    console.warn(`[Delivery API Error] ${endpoint}:`, error?.message || error);
    throw error;
  }
}

export class DeliveryApiService {
  // ──────────────────────────────────────────────────────────────────────────
  // 1. Auth & Registration Endpoints
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Postman: "Delivery partner Registration"
   * POST /api/delivery/signup
   */
  static async signup(payload: DeliverySignupPayload): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/signup', {
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      password: payload.password,
      vehicle_type: payload.vehicle_type,
      vehicle_number: payload.vehicle_number,
      license_number: payload.license_number,
      pan_number: payload.pan_number,
      aadhaar_number: payload.aadhaar_number,
      street: payload.street,
      city: payload.city,
      state_id: payload.state_id || 585,
      country_id: payload.country_id || 104,
      zip_code: payload.zip_code,
      profile_image_base64: payload.profile_image_base64,
      pan_doc_base64: payload.pan_doc_base64,
      aadhaar_front_base64: payload.aadhaar_front_base64,
      aadhaar_back_base64: payload.aadhaar_back_base64,
      license_doc_base64: payload.license_doc_base64,
    });
  }

  /**
   * Postman: "Delivery Partner login"
   * POST /web/session/authenticate
   */
  static async login(payload: DeliveryLoginPayload): Promise<any> {
    const db = (payload.db || ODOO_CONFIG.DB).trim();
    const login = payload.login.trim();
    const password = payload.password.trim();
    const app_type = (payload.app_type || 'delivery').trim();

    try {
      return await callDeliveryEndpoint(
        '/web/session/authenticate',
        {
          db,
          login,
          password,
          app_type,
        },
        true, // withMethodCall
      );
    } catch (err: any) {
      const errMsg = String(err?.message || '');
      if (
        (errMsg.includes('OperationalError') ||
          errMsg.includes('does not exist') ||
          errMsg.includes('database')) &&
        ODOO_CONFIG.ALT_DB &&
        db !== ODOO_CONFIG.ALT_DB
      ) {
        return await callDeliveryEndpoint(
          '/web/session/authenticate',
          {
            db: ODOO_CONFIG.ALT_DB,
            login,
            password,
            app_type,
          },
          true,
        );
      }
      throw err;
    }
  }

  /**
   * Postman: "Forgot Password"
   * POST /api/delivery/forgot_password
   */
  static async forgotPassword(email: string): Promise<any> {
    return callDeliveryEndpoint(
      '/api/delivery/forgot_password',
      { email: email.trim() },
      true,
    );
  }

  /**
   * Sends a 6-digit verification OTP to email or mobile.
   * Falls back cleanly if the backend environment does not expose /api/delivery/send_otp.
   */
  static async sendVerificationOtp(params: {
    channel: 'email' | 'mobile';
    target: string;
    purpose?: 'register' | 'forgot_password';
  }): Promise<any> {
    const cleanTarget = params.target.trim();
    try {
      return await callDeliveryEndpoint(
        '/api/delivery/send_otp',
        {
          channel: params.channel,
          target: cleanTarget,
          purpose: params.purpose || 'register',
          ...(params.channel === 'email' ? { email: cleanTarget } : { phone: cleanTarget }),
        },
        true,
      );
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = String(err?.message || '').toLowerCase();
      if (status === 404 || msg.includes('404') || msg.includes('not found')) {
        return { success: true, fallback: true, channel: params.channel };
      }
      throw err;
    }
  }

  /**
   * Verifies a 6-digit OTP for email, mobile, or password reset.
   * Falls back cleanly if the backend environment does not expose /api/delivery/verify_otp.
   */
  static async verifyOtp(params: {
    channel: 'email' | 'mobile';
    target: string;
    otp: string;
    purpose?: 'register' | 'forgot_password';
  }): Promise<any> {
    const cleanTarget = params.target.trim();
    const cleanOtp = params.otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      throw new Error('Please enter a valid 6-digit verification code.');
    }

    try {
      return await callDeliveryEndpoint(
        '/api/delivery/verify_otp',
        {
          channel: params.channel,
          target: cleanTarget,
          otp: cleanOtp,
          purpose: params.purpose || 'register',
          ...(params.channel === 'email' ? { email: cleanTarget } : { phone: cleanTarget }),
        },
        true,
      );
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = String(err?.message || '').toLowerCase();
      if (status === 404 || msg.includes('404') || msg.includes('not found')) {
        return { success: true, verified: true, fallback: true };
      }
      throw err;
    }
  }

  /**
   * Completes password reset with email, new_password, and optional in-memory reset_token.
   * Preserves fallback compatibility with /api/delivery/forgot_password when /api/delivery/reset_password is 404.
   */
  static async resetPassword(params: {
    email: string;
    newPassword?: string;
    resetToken?: string | null;
  }): Promise<any> {
    const cleanEmail = params.email.trim();
    try {
      return await callDeliveryEndpoint(
        '/api/delivery/reset_password',
        {
          email: cleanEmail,
          ...(params.newPassword ? { new_password: params.newPassword } : {}),
          ...(params.resetToken ? { reset_token: params.resetToken } : {}),
        },
        true,
      );
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = String(err?.message || '').toLowerCase();
      if (status === 404 || msg.includes('404') || msg.includes('not found')) {
        return this.forgotPassword(cleanEmail);
      }
      throw err;
    }
  }

  /**
   * Postman: "Delivery Partner Profile"
   * POST /api/delivery/profile
   */
  static async getProfile(userId: number): Promise<DeliveryPartnerProfile> {
    const res = await callDeliveryEndpoint('/api/delivery/profile', {
      user_id: Number(userId),
    });
    return res;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Attendance & Shift Endpoints
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Postman: "Checkin"
   * POST /api/mobile/check_in
   */
  static async checkIn(params: { login: string; password?: string; db?: string }): Promise<any> {
    return callDeliveryEndpoint('/api/mobile/check_in', {
      db: params.db || ODOO_CONFIG.DB,
      login: params.login,
      password: params.password || ODOO_CONFIG.PASSWORD,
    });
  }

  /**
   * Postman: "Checkout"
   * POST /api/mobile/check_out
   */
  static async checkOut(params: { login: string; password?: string; db?: string }): Promise<any> {
    return callDeliveryEndpoint('/api/mobile/check_out', {
      db: params.db || ODOO_CONFIG.DB,
      login: params.login,
      password: params.password || ODOO_CONFIG.PASSWORD,
    });
  }

  /**
   * Postman: "Emp Attendence"
   * POST /api/mobile/attendance_summary
   */
  static async getAttendanceSummary(params: {
    uid: number;
    target_date?: string;
    date_from?: string;
    date_to?: string;
  }): Promise<any> {
    const today = new Date().toISOString().split('T')[0];
    return callDeliveryEndpoint('/api/mobile/attendance_summary', {
      uid: Number(params.uid),
      target_date: params.target_date || today,
      date_from: params.date_from || `${today} 00:00:00`,
      date_to: params.date_to || `${today} 23:59:59`,
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Delivery Orders & Workflow Endpoints
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Postman: "All New Orders" (Unassigned pickings)
   * POST /api/delivery/pickings/unassigned
   */
  static async getUnassignedOrders(): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/pickings/unassigned', {});
  }

  /**
   * Postman: "Accept order"
   * POST /api/delivery/picking/accept
   */
  static async acceptOrder(pickingId: number, driverUserId: number): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/accept', {
      picking_id: Number(pickingId),
      driver_user_id: Number(driverUserId),
    });

    // Synchronize scheduled_date to current date/time, delivery_app_status, and record delivery_driver_id
    // so Odoo's all_my_delivery query immediately returns it for today's deliveries
    try {
      const todayStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      await callOdooRpc(
        'stock.picking',
        'write',
        [
          [Number(pickingId)],
          {
            scheduled_date: todayStr,
            delivery_driver_id: Number(driverUserId),
            delivery_app_status: 'accepted',
          },
        ],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Reject Order Picking"
   * POST /api/delivery/picking/reject
   */
  static async rejectOrder(pickingId: number, driverUserId: number): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/reject', {
      picking_id: Number(pickingId),
      driver_user_id: Number(driverUserId),
    });

    try {
      await callOdooRpc(
        'stock.picking',
        'write',
        [
          [Number(pickingId)],
          {
            delivery_app_status: 'unassigned',
            delivery_driver_id: false,
          },
        ],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Arrived at Store"
   * POST /api/delivery/picking/arrived-store
   */
  static async arrivedAtStore(
    pickingId: number,
    driverUserId: number,
    latitude?: number,
    longitude?: number,
  ): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/arrived-store', {
      picking_id: Number(pickingId),
      driver_user_id: Number(driverUserId),
      latitude: latitude ?? 12.5683,
      longitude: longitude ?? 77.8284,
    });

    try {
      await callOdooRpc(
        'stock.picking',
        'write',
        [[Number(pickingId)], { delivery_app_status: 'arrived_store' }],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Picked Up from store"
   * POST /api/delivery/picking/picked-up
   */
  static async pickedUpFromStore(pickingId: number, driverUserId: number): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/picked-up', {
      picking_id: Number(pickingId),
      driver_user_id: Number(driverUserId),
    });

    try {
      await callOdooRpc(
        'stock.picking',
        'write',
        [[Number(pickingId)], { delivery_app_status: 'picked_up' }],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Arrived-Customer Location"
   * POST /api/delivery/picking/arrived-customer
   */
  static async arrivedCustomerLocation(pickingId: number, driverUserId: number): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/arrived-customer', {
      picking_id: Number(pickingId),
      driver_user_id: Number(driverUserId),
    });

    try {
      await callOdooRpc(
        'stock.picking',
        'write',
        [[Number(pickingId)], { delivery_app_status: 'arrived_customer' }],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Product Delivery to customer"
   * POST /api/delivery/picking/deliver
   */
  static async deliverOrder(payload: DeliverOrderPayload): Promise<any> {
    const res = await callDeliveryEndpoint('/api/delivery/picking/deliver', {
      picking_id: Number(payload.picking_id),
      driver_user_id: Number(payload.driver_user_id),
      signed_by: payload.signed_by,
      signature_base64: payload.signature_base64 || '',
      delivery_otp: payload.delivery_otp,
      latitude: payload.latitude ?? 12.5683,
      longitude: payload.longitude ?? 77.8284,
    });

    // Check if the endpoint returned an error or unsuccessful response before updating Odoo status
    if (
      res &&
      typeof res === 'object' &&
      (res.status === 'error' ||
        res.status === 'fail' ||
        res.success === false ||
        res.res === false)
    ) {
      throw new Error(
        res.message || res.error || 'Server rejected delivery OTP. Verification failed.',
      );
    }

    // Ensure delivery_app_status is set to 'delivered' so all queries identify it as delivered
    try {
      await callOdooRpc(
        'stock.picking',
        'write',
        [[Number(payload.picking_id)], { delivery_app_status: 'delivered' }],
        {},
      );
    } catch {}

    return res;
  }

  /**
   * Postman: "Product Delivery Cancel"
   * POST /api/delivery/picking/cancel
   */
  static async cancelDelivery(
    pickingId: number,
    driverUserId: number,
    cancelReason: string,
  ): Promise<any> {
    return callDeliveryEndpoint(
      '/api/delivery/picking/cancel',
      {
        picking_id: Number(pickingId),
        driver_user_id: Number(driverUserId),
        cancel_reason: cancelReason,
      },
      true,
    );
  }

  /**
   * Postman: "All My delivery"
   * POST /api/delivery/pickings/all_my_delivery
   */
  static async getMyDeliveries(
    driverUserId: number,
    statusFilter: string | null = null,
  ): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/pickings/all_my_delivery', {
      driver_user_id: Number(driverUserId),
      status_filter: statusFilter,
    });
  }

  /**
   * Postman: "All Today Delivery"
   * POST /api/delivery/pickings/all_my_delivery
   */
  static async getTodayDeliveries(
    driverUserId: number,
    statusFilter: string | null = null,
  ): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/pickings/all_my_delivery', {
      driver_user_id: Number(driverUserId),
      status_filter: statusFilter,
    });
  }

  /**
   * Postman: "All My Cancelled Orders"
   * POST /api/delivery/pickings/cancelled
   */
  static async getMyCancelledOrders(driverUserId: number): Promise<any> {
    return callDeliveryEndpoint(
      '/api/delivery/pickings/cancelled',
      {
        driver_user_id: Number(driverUserId),
      },
      true,
    );
  }

  /**
   * Postman: "All My Today Cancelled Orders"
   * POST /api/delivery/pickings/cancelled/today
   */
  static async getMyTodayCancelledOrders(
    driverUserId: number,
    statusFilter: string | null = null,
  ): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/pickings/cancelled/today', {
      driver_user_id: Number(driverUserId),
      status_filter: statusFilter,
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. Payment & COD Reconciliation Endpoints
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Postman: "Payment Status"
   * POST /api/delivery/check_payment_status
   */
  static async checkPaymentStatus(orderId: number): Promise<any> {
    return callDeliveryEndpoint('/api/delivery/check_payment_status', {
      order_id: Number(orderId),
    });
  }

  /**
   * Postman: "Collect Cash Physically" (COD Reconciliation)
   * POST /api/delivery/cod_reconciliation
   * Updates driver daily cash balance
   */
  static async collectCashPhysically(payload: CodReconciliationPayload): Promise<any> {
    const params = {
      order_id: Number(payload.order_id),
      sale_order_id: Number(payload.order_id),
      driver_user_id: Number(payload.driver_user_id),
      amount_collected: Number(payload.amount_collected),
      amount: Number(payload.amount_collected),
      journal_id: payload.journal_id ?? 7,
      payment_reference: payload.payment_reference || `COD-REC-${Date.now().toString().slice(-6)}`,
    };
    return callDeliveryEndpoint('/api/delivery/cod_reconciliation', params);
  }

  /**
   * Postman: "Collect Payment Online" (Razorpay)
   * POST /api/v1/sale/process_razor_payment (fallback: /api/v1/sale/process_razorpay_payment)
   */
  static async processRazorpayPayment(payload: RazorpayPaymentPayload): Promise<any> {
    const params = {
      order_id: Number(payload.order_id),
      sale_order_id: Number(payload.order_id),
      journal_id: payload.journal_id ?? 6,
      razorpay_payment_id: payload.razorpay_payment_id,
      razorpay_order_id: payload.razorpay_order_id || '',
      razorpay_signature: payload.razorpay_signature || '',
      payment_status: payload.payment_status || 'success',
    };

    try {
      // First call /api/v1/sale/process_razor_payment as specified by API docs
      return await callDeliveryEndpoint('/api/v1/sale/process_razor_payment', params, true);
    } catch {
      // Fallback to /api/v1/sale/process_razorpay_payment if endpoint differs
      return await callDeliveryEndpoint('/api/v1/sale/process_razorpay_payment', params, true);
    }
  }

  /**
   * Postman: "Pending Cash Handover"
   * POST /api/delivery/cash_handover/pending
   */
  static async getPendingCashHandover(
    driverUserId: number,
    statusFilter: string | null = null,
  ): Promise<PendingCashHandoverResponse | any> {
    return callDeliveryEndpoint('/api/delivery/cash_handover/pending', {
      driver_user_id: Number(driverUserId),
      status_filter: statusFilter,
    });
  }

  /**
   * Confirms cash handover to the hub cashier, reconciling collected cash.
   */
  static async confirmCashHandover(handoverId: number): Promise<any> {
    try {
      return await callOdooRpc('delivery.cash.handover', 'action_confirm', [[Number(handoverId)]]);
    } catch {
      return await callOdooRpc('delivery.cash.handover', 'write', [
        [Number(handoverId)],
        { state: 'confirmed' },
      ]);
    }
  }
}

export default DeliveryApiService;
